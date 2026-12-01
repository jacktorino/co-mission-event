<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateEventTicketingRequest;
use App\Http\Requests\UploadEventPaymentQrRequest;
use App\Models\Event;
use App\Models\TicketOrder;
use App\Models\TicketPayment;
use App\Models\TicketPromotion;
use App\Models\TicketType;
use App\Models\User;
use App\Services\AttendeeNotificationService;
use App\Services\EventAvailabilityService;
use App\Services\EventRegistrationService;
use App\Services\TicketOrderService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Throwable;

class TicketingController extends Controller
{
    public function index(
        Request $request,
        Event $event,
        EventAvailabilityService $availability,
    ): Response {
        return $this->renderIndex($request, $event, $availability, 'tickets');
    }

    public function payments(
        Request $request,
        Event $event,
        EventAvailabilityService $availability,
    ): Response {
        return $this->renderIndex($request, $event, $availability, 'payments');
    }

    public function uploadPaymentQr(
        UploadEventPaymentQrRequest $request,
        Event $event,
        string $provider,
    ): JsonResponse {
        $qrUpload = $request->file('qr');

        if (! $qrUpload instanceof UploadedFile) {
            throw new RuntimeException('Unable to read the event payment QR code.');
        }

        $attribute = $provider === 'gcash' ? 'gcash_qr_path' : 'maya_qr_path';
        $oldQrPath = $event->{$attribute};
        $path = $qrUpload->storePublicly('events/payment-qr', 'public');

        if (! is_string($path)) {
            throw new RuntimeException('Unable to store the event payment QR code.');
        }

        try {
            $event->update([$attribute => $path]);
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($path);

            throw $exception;
        }

        if ($oldQrPath !== null && $oldQrPath !== $path) {
            Storage::disk('public')->delete($oldQrPath);
        }

        return response()->json([
            'provider' => $provider,
            'path' => $path,
            'url' => '/storage/'.ltrim($path, '/'),
        ]);
    }

    private function renderIndex(
        Request $request,
        Event $event,
        EventAvailabilityService $availability,
        string $section,
    ): Response {
        $this->ensureEventIsManageable($request, $event);
        $event->loadMissing('venues:id,name');
        $orders = $event->ticketOrders()
            ->with([
                'registration:id,event_id,name,email,status',
                'payment',
                'transactions.actor:id,name',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (TicketOrder $order): array => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'ticket_name' => $order->ticket_name,
                'ticket_category' => $order->ticket_category,
                'price_cents' => $order->price_cents,
                'discount_cents' => $order->discount_cents,
                'total_cents' => $order->total_cents,
                'currency' => $order->currency,
                'promo_code' => $order->promo_code,
                'status' => $order->status,
                'created_at' => $order->created_at?->toIso8601String(),
                'attendee' => [
                    'name' => $order->registration->name,
                    'email' => $order->registration->email,
                    'registration_status' => $order->registration->status,
                ],
                'payment' => $order->payment === null ? null : [
                    'method' => $order->payment->method,
                    'reference_number' => $order->payment->reference_number,
                    'status' => $order->payment->status,
                    'review_note' => $order->payment->review_note,
                    'reviewed_at' => $order->payment->reviewed_at?->toIso8601String(),
                    'refund_reference' => $order->payment->refund_reference,
                    'refunded_at' => $order->payment->refunded_at?->toIso8601String(),
                    'proof_mime' => Storage::disk('local')->mimeType($order->payment->proof_path),
                    'proof_url' => route('events.tickets.proof', [
                        'event' => $event->id,
                        'ticketOrder' => $order->id,
                    ]),
                ],
                'transactions' => $order->transactions
                    ->map(fn ($transaction): array => [
                        'kind' => $transaction->kind,
                        'status' => $transaction->status,
                        'amount_cents' => $transaction->amount_cents,
                        'reference' => $transaction->reference,
                        'note' => $transaction->note,
                        'created_at' => $transaction->created_at?->toIso8601String(),
                        'actor_name' => $transaction->actor?->name ?? 'Attendee',
                    ])
                    ->all(),
            ]);

        return Inertia::render(
            $section === 'payments' ? 'events/payments/index' : 'events/tickets/create',
            [
                'section' => $section,
                'eventNavigation' => $this->eventManagementNavigation($request, $event),
                'event' => [
                    'id' => $event->id,
                    'title' => $event->title,
                    'timezone' => $event->timezone,
                    'venue_ids' => $event->venues->pluck('id')->all(),
                    'venue_names' => $event->venues->isEmpty()
                        ? array_values(array_filter([$event->venue]))
                        : $event->venues->pluck('name')->all(),
                    'payment_instructions' => $event->payment_instructions,
                    'gcash_payment_instructions' => $event->gcash_payment_instructions,
                    'maya_payment_instructions' => $event->maya_payment_instructions,
                    'gcash_qr_url' => $event->gcash_qr_path === null
                        ? null
                        : '/storage/'.ltrim($event->gcash_qr_path, '/'),
                    'maya_qr_url' => $event->maya_qr_path === null
                        ? null
                        : '/storage/'.ltrim($event->maya_qr_path, '/'),
                ],
                'availabilityBookings' => $availability->bookingsForOrganization(
                    (int) $event->organization_id,
                    $event->id,
                ),
                'ticketTypes' => $event->ticketTypes()
                    ->withCount([
                        'orders as reserved_count' => fn (Builder $query) => $query
                            ->whereIn('status', ['pending_payment', 'paid']),
                        'orders',
                    ])
                    ->orderBy('id')
                    ->get()
                    ->map(fn (TicketType $ticket): array => [
                        'id' => $ticket->id,
                        'name' => $ticket->name,
                        'category' => $ticket->category,
                        'description' => $ticket->description,
                        'price' => $this->centsToDecimal($ticket->price_cents),
                        'price_cents' => $ticket->price_cents,
                        'quantity_limit' => $ticket->quantity_limit,
                        'reserved_count' => $ticket->reserved_count,
                        'orders_count' => $ticket->orders_count,
                        'sales_starts_at' => $ticket->sales_starts_at?->copy()
                            ->setTimezone($event->timezone)
                            ->format('Y-m-d\TH:i'),
                        'sales_ends_at' => $ticket->sales_ends_at?->copy()
                            ->setTimezone($event->timezone)
                            ->format('Y-m-d\TH:i'),
                        'is_active' => $ticket->is_active,
                    ])
                    ->all(),
                'promotions' => $event->ticketPromotions()
                    ->orderBy('id')
                    ->get()
                    ->map(fn (TicketPromotion $promotion): array => [
                        'id' => $promotion->id,
                        'code' => $promotion->code,
                        'discount_type' => $promotion->discount_type,
                        'discount_value' => $promotion->discount_type === 'fixed'
                            ? $this->centsToDecimal($promotion->discount_value)
                            : (string) $promotion->discount_value,
                        'usage_limit' => $promotion->usage_limit,
                        'starts_at' => $promotion->starts_at?->copy()
                            ->setTimezone($event->timezone)
                            ->format('Y-m-d\TH:i'),
                        'ends_at' => $promotion->ends_at?->copy()
                            ->setTimezone($event->timezone)
                            ->format('Y-m-d\TH:i'),
                        'is_active' => $promotion->is_active,
                    ])
                    ->all(),
                'orders' => $orders,
                'orderCounts' => $event->ticketOrders()
                    ->selectRaw('status, count(*) as aggregate')
                    ->groupBy('status')
                    ->pluck('aggregate', 'status'),
            ],
        );
    }

    public function update(
        UpdateEventTicketingRequest $request,
        Event $event,
        EventAvailabilityService $availability,
    ): RedirectResponse {
        $data = $request->validated();
        $this->validateTicketingAvailability($data, $event, $availability);
        $oldQrPaths = [
            'gcash_qr_path' => $event->gcash_qr_path,
            'maya_qr_path' => $event->maya_qr_path,
        ];
        DB::transaction(function () use ($data, $event): void {
                $lockedEvent = Event::query()->lockForUpdate()->findOrFail($event->id);

                foreach ($data['deleted_ticket_type_ids'] ?? [] as $ticketId) {
                    $ticket = $lockedEvent->ticketTypes()
                        ->lockForUpdate()
                        ->findOrFail((int) $ticketId);

                    if ($ticket->orders()->exists()) {
                        throw ValidationException::withMessages([
                            'tickets' => "Ticket {$ticket->name} has order history and cannot be deleted. Deactivate it instead.",
                        ]);
                    }

                    $ticket->delete();
                }

                foreach ($data['tickets'] ?? [] as $ticketData) {
                    $ticketPayload = [
                        'name' => trim($ticketData['name']),
                        'category' => $ticketData['category'],
                        'description' => $ticketData['description'] ?? null,
                        'price_cents' => $this->decimalToCents($ticketData['price']),
                        'quantity_limit' => filled($ticketData['quantity_limit'] ?? null)
                            ? (int) $ticketData['quantity_limit']
                            : null,
                        'sales_starts_at' => $this->localDateToUtc(
                            $ticketData['sales_starts_at'] ?? null,
                            $lockedEvent->timezone,
                        ),
                        'sales_ends_at' => $this->localDateToUtc(
                            $ticketData['sales_ends_at'] ?? null,
                            $lockedEvent->timezone,
                        ),
                        'is_active' => $this->toBoolean($ticketData['is_active']),
                    ];

                    if (filled($ticketData['id'] ?? null)) {
                        $ticket = $lockedEvent->ticketTypes()
                            ->lockForUpdate()
                            ->findOrFail((int) $ticketData['id']);
                        $reservedCount = $ticket->orders()
                            ->whereIn('status', ['pending_payment', 'paid'])
                            ->count();

                        if (
                            $ticketPayload['quantity_limit'] !== null
                            && $ticketPayload['quantity_limit'] < $reservedCount
                        ) {
                            throw ValidationException::withMessages([
                                'tickets' => "The ticket limit for {$ticket->name} cannot be lower than its current sales.",
                            ]);
                        }

                        $ticket->update($ticketPayload);
                    } else {
                        $lockedEvent->ticketTypes()->create($ticketPayload);
                    }
                }

                foreach ($data['deleted_promotion_ids'] ?? [] as $promotionId) {
                    $lockedEvent->ticketPromotions()
                        ->whereKey((int) $promotionId)
                        ->delete();
                }

                foreach ($data['promotions'] ?? [] as $promotionData) {
                    $discountType = $promotionData['discount_type'];
                    $promotionPayload = [
                        'code' => $promotionData['code'],
                        'discount_type' => $discountType,
                        'discount_value' => $discountType === 'fixed'
                            ? $this->decimalToCents($promotionData['discount_value'])
                            : (int) $promotionData['discount_value'],
                        'usage_limit' => filled($promotionData['usage_limit'] ?? null)
                            ? (int) $promotionData['usage_limit']
                            : null,
                        'starts_at' => $this->localDateToUtc(
                            $promotionData['starts_at'] ?? null,
                            $lockedEvent->timezone,
                        ),
                        'ends_at' => $this->localDateToUtc(
                            $promotionData['ends_at'] ?? null,
                            $lockedEvent->timezone,
                        ),
                        'is_active' => $this->toBoolean($promotionData['is_active']),
                    ];

                    if (filled($promotionData['id'] ?? null)) {
                        $lockedEvent->ticketPromotions()
                            ->whereKey((int) $promotionData['id'])
                            ->update($promotionPayload);
                    } else {
                        $lockedEvent->ticketPromotions()->create($promotionPayload);
                    }
                }

                $eventPayload = [];

                if (array_key_exists('payment_instructions', $data)) {
                    $eventPayload['payment_instructions'] = $data['payment_instructions'];
                }

                foreach ([
                    'gcash_payment_instructions',
                    'maya_payment_instructions',
                ] as $attribute) {
                    if (array_key_exists($attribute, $data)) {
                        $eventPayload[$attribute] = $data[$attribute];
                    }
                }

                foreach ([
                    'gcash_qr_path' => 'remove_gcash_payment_qr',
                    'maya_qr_path' => 'remove_maya_payment_qr',
                ] as $attribute => $removeInput) {
                    if ($this->toBoolean($data[$removeInput] ?? false)) {
                        $eventPayload[$attribute] = null;
                    }
                }

                $lockedEvent->update($eventPayload);
        });

        $event->refresh();

        foreach ($oldQrPaths as $attribute => $oldQrPath) {
            if ($oldQrPath !== null && $event->{$attribute} !== $oldQrPath) {
                Storage::disk('public')->delete($oldQrPath);
            }
        }

        return back()->with('success', 'Ticketing settings saved.');
    }

    public function approvePayment(
        Request $request,
        Event $event,
        TicketOrder $ticketOrder,
        TicketOrderService $ticketOrders,
        EventRegistrationService $registrations,
        AttendeeNotificationService $notifications,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $data = $request->validate(['note' => ['nullable', 'string', 'max:1000']]);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        abort_unless($ticketOrder->event_id === $event->id, 404);

        $order = $ticketOrders->reviewPayment($ticketOrder, $actor, true, $data['note'] ?? null);
        $registration = $order->registration()->firstOrFail();

        if (
            $registration->status === 'pending'
            && ! $event->registration_requires_approval
        ) {
            $registrations->approve($event, $registration, $actor);
        }

        $registration->refresh();

        if ($registration->status !== 'confirmed') {
            $notifications->sendPaymentVerified($event, $registration, $order);
        }

        return back()->with('success', 'Payment verified.');
    }

    public function rejectPayment(
        Request $request,
        Event $event,
        TicketOrder $ticketOrder,
        TicketOrderService $ticketOrders,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $data = $request->validate(['note' => ['nullable', 'string', 'max:1000']]);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        abort_unless($ticketOrder->event_id === $event->id, 404);

        $order = $ticketOrders->reviewPayment($ticketOrder, $actor, false, $data['note'] ?? null);
        $registration = $order->registration()->firstOrFail();

        if (in_array($registration->status, ['pending', 'waitlisted'], true)) {
            $registrations->reject($event, $registration, $actor);
        }

        return back()->with('success', 'Payment proof rejected and order released.');
    }

    public function refund(
        Request $request,
        Event $event,
        TicketOrder $ticketOrder,
        TicketOrderService $ticketOrders,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:100'],
            'note' => ['required', 'string', 'max:1000'],
        ]);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        abort_unless($ticketOrder->event_id === $event->id, 404);

        $order = $ticketOrders->refund(
            $ticketOrder,
            $actor,
            $data['reference'],
            $data['note'],
        );
        $registration = $order->registration()->firstOrFail();

        if (in_array($registration->status, ['pending', 'confirmed', 'waitlisted'], true)) {
            $registrations->cancelByOrganizer($event, $registration, $actor);
        }

        return back()->with('success', 'Refund recorded and ticket released.');
    }

    public function proof(Request $request, Event $event, TicketOrder $ticketOrder): JsonResponse
    {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($ticketOrder->event_id === $event->id, 404);
        $payment = $ticketOrder->payment()->first();
        abort_unless($payment instanceof TicketPayment, 404);
        abort_unless(Storage::disk('local')->exists($payment->proof_path), 404);

        $disk = Storage::disk('local');
        $mimeType = $disk->mimeType($payment->proof_path);
        abort_unless(
            is_string($mimeType)
                && (str_starts_with($mimeType, 'image/') || $mimeType === 'application/pdf'),
            415,
        );

        return response()->json([
            'mime_type' => $mimeType,
            'contents' => base64_encode($disk->get($payment->proof_path)),
        ], headers: [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function ensureEventIsManageable(Request $request, Event $event): void
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User
                && ($user->isPlatformAdmin() || $event->organization_id === $user->organization_id),
            404,
        );
    }

    private function decimalToCents(string|int|float $amount): int
    {
        $parts = explode('.', (string) $amount, 2);
        $whole = (int) $parts[0];
        $fraction = (int) str_pad(substr($parts[1] ?? '', 0, 2), 2, '0');

        return ($whole * 100) + $fraction;
    }

    private function centsToDecimal(int $amount): string
    {
        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }

    private function toBoolean(mixed $value): bool
    {
        return in_array($value, [true, 1, '1', 'true'], true);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function validateTicketingAvailability(
        array $data,
        Event $event,
        EventAvailabilityService $availability,
    ): void {
        if ($event->organization_id === null) {
            return;
        }

        $bookings = $availability->bookingsForOrganization(
            $event->organization_id,
            $event->id,
        );
        $venueIds = $event->venues()->pluck('venues.id')->all();
        $venueName = $venueIds === [] ? $event->venue : null;
        $dateFields = [
            'tickets' => ['sales_starts_at', 'sales_ends_at'],
            'promotions' => ['starts_at', 'ends_at'],
        ];
        $errors = [];

        foreach ($dateFields as $collection => $fields) {
            foreach ($data[$collection] ?? [] as $index => $record) {
                if (! is_array($record)) {
                    continue;
                }

                foreach ($fields as $field) {
                    $instant = $this->localDateToUtc(
                        $record[$field] ?? null,
                        $event->timezone,
                    );

                    if (
                        $instant !== null
                        && $availability->instantIsBooked(
                            $bookings,
                            $venueIds,
                            $venueName,
                            $instant,
                        )
                    ) {
                        $errors["{$collection}.{$index}.{$field}"] = 'The selected time overlaps an existing booking at this venue.';
                    }
                }
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    private function localDateToUtc(mixed $value, string $timezone): ?Carbon
    {
        return is_string($value) && $value !== ''
            ? Carbon::parse($value, $timezone)->utc()
            : null;
    }
}
