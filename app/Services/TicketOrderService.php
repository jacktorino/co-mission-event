<?php

namespace App\Services;

use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketOrder;
use App\Models\TicketPromotion;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class TicketOrderService
{
    /**
     * Create an order from validated checkout data while the registration transaction is open.
     *
     * @param  array{
     *     ticket_type_id: int,
     *     promo_code?: string|null,
     *     payment_method?: string|null,
     *     reference_number?: string|null,
     *     payment_proof_path?: string|null
     * }  $data
     */
    public function createForRegistration(
        Event $event,
        Registration $registration,
        array $data,
    ): TicketOrder {
        $ticketType = $event->ticketTypes()
            ->whereKey($data['ticket_type_id'])
            ->lockForUpdate()
            ->first();

        if (
            $ticketType === null
            || ! $ticketType->is_active
            || ($ticketType->sales_starts_at !== null && $ticketType->sales_starts_at->isFuture())
            || ($ticketType->sales_ends_at !== null && $ticketType->sales_ends_at->isPast())
        ) {
            throw ValidationException::withMessages([
                'ticket_type_id' => 'This ticket is not currently available for sale.',
            ]);
        }

        if ($ticketType->quantity_limit !== null) {
            $reservedQuantity = $ticketType->orders()
                ->whereIn('status', ['pending_payment', 'paid'])
                ->count();

            if ($reservedQuantity >= $ticketType->quantity_limit) {
                throw ValidationException::withMessages([
                    'ticket_type_id' => 'This ticket has sold out.',
                ]);
            }
        }

        $promotion = $this->promotion($event, $data['promo_code'] ?? null);
        $discountCents = $promotion === null
            ? 0
            : $this->discountFor($ticketType->price_cents, $promotion);
        $totalCents = max(0, $ticketType->price_cents - $discountCents);
        $paymentMethod = $data['payment_method'] ?? null;
        $proofPath = $data['payment_proof_path'] ?? null;

        if ($totalCents > 0 && (
            ! in_array($paymentMethod, ['gcash', 'maya', 'manual'], true)
            || ! is_string($proofPath)
        )) {
            throw ValidationException::withMessages([
                'payment_proof' => 'Upload proof of payment for this paid ticket.',
            ]);
        }

        $order = $event->ticketOrders()->create([
            'registration_id' => $registration->id,
            'ticket_type_id' => $ticketType->id,
            'order_number' => $this->newOrderNumber(),
            'ticket_name' => $ticketType->name,
            'ticket_category' => $ticketType->category,
            'price_cents' => $ticketType->price_cents,
            'discount_cents' => $discountCents,
            'total_cents' => $totalCents,
            'currency' => 'PHP',
            'promo_code' => $promotion?->code,
            'status' => $totalCents === 0 ? 'paid' : 'pending_payment',
        ]);

        if ($totalCents === 0) {
            $order->transactions()->create([
                'kind' => 'ticket_issued',
                'status' => 'paid',
                'amount_cents' => 0,
                'note' => 'Free ticket issued.',
            ]);

            return $order;
        }

        $payment = $order->payment()->create([
            'method' => $paymentMethod,
            'reference_number' => $data['reference_number'] ?? null,
            'proof_path' => $proofPath,
            'status' => 'pending',
            'amount_cents' => $totalCents,
        ]);

        $order->transactions()->create([
            'ticket_payment_id' => $payment->id,
            'kind' => 'payment_submitted',
            'status' => 'pending',
            'amount_cents' => $totalCents,
            'reference' => $payment->reference_number,
            'note' => 'Attendee submitted manual payment proof.',
        ]);

        return $order;
    }

    public function reviewPayment(
        TicketOrder $order,
        User $actor,
        bool $approved,
        ?string $note,
    ): TicketOrder {
        return DB::transaction(function () use ($order, $actor, $approved, $note): TicketOrder {
            $lockedOrder = TicketOrder::query()
                ->with('payment')
                ->lockForUpdate()
                ->findOrFail($order->id);
            $payment = $lockedOrder->payment;

            if ($lockedOrder->status !== 'pending_payment' || $payment === null || $payment->status !== 'pending') {
                throw ValidationException::withMessages([
                    'order' => 'This order no longer has a payment awaiting review.',
                ]);
            }

            $status = $approved ? 'verified' : 'rejected';
            $orderStatus = $approved ? 'paid' : 'rejected';
            $payment->update([
                'status' => $status,
                'reviewed_by_user_id' => $actor->id,
                'review_note' => $note,
                'reviewed_at' => now(),
            ]);
            $lockedOrder->update(['status' => $orderStatus]);
            $lockedOrder->transactions()->create([
                'ticket_payment_id' => $payment->id,
                'actor_user_id' => $actor->id,
                'kind' => $approved ? 'payment_verified' : 'payment_rejected',
                'status' => $status,
                'amount_cents' => $payment->amount_cents,
                'reference' => $payment->reference_number,
                'note' => $note,
            ]);

            return $lockedOrder->load('payment');
        });
    }

    public function refund(
        TicketOrder $order,
        User $actor,
        string $reference,
        string $note,
    ): TicketOrder {
        return DB::transaction(function () use ($order, $actor, $reference, $note): TicketOrder {
            $lockedOrder = TicketOrder::query()
                ->with('payment')
                ->lockForUpdate()
                ->findOrFail($order->id);
            $payment = $lockedOrder->payment;

            if ($lockedOrder->status !== 'paid' || $payment === null || $payment->status !== 'verified') {
                throw ValidationException::withMessages([
                    'order' => 'Only verified, paid orders can be refunded.',
                ]);
            }

            $payment->update([
                'status' => 'refunded',
                'refund_reference' => $reference,
                'review_note' => $note,
                'refunded_at' => now(),
            ]);
            $lockedOrder->update(['status' => 'refunded']);
            $lockedOrder->transactions()->create([
                'ticket_payment_id' => $payment->id,
                'actor_user_id' => $actor->id,
                'kind' => 'refund_recorded',
                'status' => 'refunded',
                'amount_cents' => $payment->amount_cents,
                'reference' => $reference,
                'note' => $note,
            ]);

            return $lockedOrder->load('payment');
        });
    }

    private function promotion(Event $event, ?string $code): ?TicketPromotion
    {
        if ($code === null || trim($code) === '') {
            return null;
        }

        $promotion = $event->ticketPromotions()
            ->where('code', Str::upper(trim($code)))
            ->lockForUpdate()
            ->first();

        if (
            $promotion === null
            || ! $promotion->is_active
            || ($promotion->starts_at !== null && $promotion->starts_at->isFuture())
            || ($promotion->ends_at !== null && $promotion->ends_at->isPast())
        ) {
            throw ValidationException::withMessages([
                'promo_code' => 'This promo code is invalid or no longer active.',
            ]);
        }

        if ($promotion->usage_limit !== null) {
            $uses = $event->ticketOrders()
                ->where('promo_code', $promotion->code)
                ->whereIn('status', ['pending_payment', 'paid'])
                ->count();

            if ($uses >= $promotion->usage_limit) {
                throw ValidationException::withMessages([
                    'promo_code' => 'This promo code has reached its usage limit.',
                ]);
            }
        }

        return $promotion;
    }

    private function discountFor(int $priceCents, TicketPromotion $promotion): int
    {
        if ($promotion->discount_type === 'percentage') {
            return intdiv($priceCents * $promotion->discount_value, 100);
        }

        return min($priceCents, $promotion->discount_value);
    }

    private function newOrderNumber(): string
    {
        do {
            $orderNumber = 'EVT-'.Str::upper(Str::random(10));
        } while (TicketOrder::query()->where('order_number', $orderNumber)->exists());

        return $orderNumber;
    }
}
