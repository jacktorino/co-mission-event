<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateEventTicketingRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $event = $this->route('event');

        if (
            $user === null
            || ! $user->hasOrganizationPermission('manage_events')
            || ! $event instanceof Event
        ) {
            return false;
        }

        abort_unless($event->organization_id === $user->organization_id, 404);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $event = $this->route('event');
        $eventId = $event instanceof Event ? $event->id : 0;
        $tickets = $this->input('tickets', []);
        $promotions = $this->input('promotions', []);
        $rules = [
            'tickets' => ['sometimes', 'array', 'max:20'],
            'tickets.*' => ['required', 'array:id,name,category,description,price,quantity_limit,sales_starts_at,sales_ends_at,is_active'],
            'tickets.*.id' => [
                'nullable',
                'integer',
                Rule::exists('ticket_types', 'id')->where('event_id', $eventId),
            ],
            'tickets.*.name' => ['required', 'string', 'max:100', 'distinct:ignore_case'],
            'tickets.*.category' => ['required', Rule::in(['standard', 'early_bird', 'vip'])],
            'tickets.*.description' => ['nullable', 'string', 'max:255'],
            'tickets.*.price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
            'tickets.*.quantity_limit' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'tickets.*.sales_starts_at' => ['nullable', 'date'],
            'tickets.*.sales_ends_at' => ['nullable', 'date', 'after:tickets.*.sales_starts_at'],
            'tickets.*.is_active' => ['required', 'boolean'],
            'deleted_ticket_type_ids' => ['sometimes', 'array', 'max:20'],
            'deleted_ticket_type_ids.*' => [
                'integer',
                Rule::exists('ticket_types', 'id')->where('event_id', $eventId),
            ],
            'promotions' => ['sometimes', 'array', 'max:20'],
            'promotions.*' => ['required', 'array:id,code,discount_type,discount_value,usage_limit,starts_at,ends_at,is_active'],
            'promotions.*.id' => [
                'nullable',
                'integer',
                Rule::exists('ticket_promotions', 'id')->where('event_id', $eventId),
            ],
            'promotions.*.code' => ['required', 'string', 'max:32', 'regex:/\A[A-Z0-9_-]+\z/', 'distinct:ignore_case'],
            'promotions.*.discount_type' => ['required', Rule::in(['percentage', 'fixed'])],
            'promotions.*.usage_limit' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'promotions.*.starts_at' => ['nullable', 'date'],
            'promotions.*.ends_at' => ['nullable', 'date'],
            'promotions.*.is_active' => ['required', 'boolean'],
            'deleted_promotion_ids' => ['sometimes', 'array', 'max:20'],
            'deleted_promotion_ids.*' => [
                'integer',
                Rule::exists('ticket_promotions', 'id')->where('event_id', $eventId),
            ],
            'payment_instructions' => ['nullable', 'string', 'max:2000'],
            'gcash_payment_instructions' => ['nullable', 'string', 'max:2000'],
            'maya_payment_instructions' => ['nullable', 'string', 'max:2000'],
            'gcash_payment_qr' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'maya_payment_qr' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'remove_gcash_payment_qr' => ['sometimes', 'boolean'],
            'remove_maya_payment_qr' => ['sometimes', 'boolean'],
        ];

        if (is_array($promotions)) {
            foreach ($promotions as $index => $promotion) {
                if (! is_array($promotion)) {
                    continue;
                }

                $rules["promotions.{$index}.discount_value"] = ($promotion['discount_type'] ?? null) === 'percentage'
                    ? ['required', 'integer', 'min:1', 'max:100']
                    : ['required', 'numeric', 'decimal:0,2', 'min:0.01', 'max:999999.99'];
            }
        }

        return $rules;
    }

    protected function prepareForValidation(): void
    {
        $promotions = $this->input('promotions');

        if (! is_array($promotions)) {
            return;
        }

        foreach ($promotions as $index => $promotion) {
            if (is_array($promotion) && is_string($promotion['code'] ?? null)) {
                $promotions[$index]['code'] = Str::upper(trim($promotion['code']));
            }
        }

        $this->merge(['promotions' => $promotions]);
    }

    /**
     * @return array<int, \Closure>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $event = $this->route('event');

                if (! $event instanceof Event || $validator->errors()->isNotEmpty()) {
                    return;
                }

                $tickets = $this->input('tickets', []);
                $hasPaidTicket = is_array($tickets) && collect($tickets)
                    ->contains(fn (mixed $ticket): bool => is_array($ticket)
                        && is_numeric($ticket['price'] ?? null)
                        && (float) $ticket['price'] > 0);

                if (
                    $hasPaidTicket
                    && trim((string) $this->input('payment_instructions', '')) === ''
                    && trim((string) $this->input('gcash_payment_instructions', '')) === ''
                    && trim((string) $this->input('maya_payment_instructions', '')) === ''
                    && ! $this->hasFile('gcash_payment_qr')
                    && ! $this->hasFile('maya_payment_qr')
                    && $event->gcash_qr_path === null
                    && $event->maya_qr_path === null
                ) {
                    $validator->errors()->add(
                        'gcash_payment_instructions',
                        'Add payment instructions or a GCash/Maya QR code before offering paid tickets.',
                    );
                }

                if (is_array($tickets)) {
                    foreach ($tickets as $index => $ticket) {
                        if (! is_array($ticket)) {
                            continue;
                        }

                        $startsAt = $ticket['sales_starts_at'] ?? null;
                        $endsAt = $ticket['sales_ends_at'] ?? null;

                        if (
                            is_string($startsAt)
                            && $startsAt !== ''
                            && is_string($endsAt)
                            && $endsAt !== ''
                            && strtotime($endsAt) <= strtotime($startsAt)
                        ) {
                            $validator->errors()->add(
                                "tickets.{$index}.sales_ends_at",
                                'Ticket sales must end after they start.',
                            );
                        }

                        if (! is_string($ticket['name'] ?? null)) {
                            continue;
                        }

                        $existingName = $event->ticketTypes()
                            ->whereRaw('LOWER(name) = ?', [Str::lower($ticket['name'])])
                            ->when(
                                is_numeric($ticket['id'] ?? null),
                                fn ($query) => $query->whereKeyNot((int) $ticket['id']),
                            )
                            ->exists();

                        if ($existingName) {
                            $validator->errors()->add(
                                "tickets.{$index}.name",
                                'A ticket with this name already exists for the event.',
                            );
                        }
                    }
                }

                $promotions = $this->input('promotions', []);

                if (is_array($promotions)) {
                    foreach ($promotions as $index => $promotion) {
                        if (! is_array($promotion)) {
                            continue;
                        }

                        $startsAt = $promotion['starts_at'] ?? null;
                        $endsAt = $promotion['ends_at'] ?? null;

                        if (
                            is_string($startsAt)
                            && $startsAt !== ''
                            && is_string($endsAt)
                            && $endsAt !== ''
                            && strtotime($endsAt) <= strtotime($startsAt)
                        ) {
                            $validator->errors()->add(
                                "promotions.{$index}.ends_at",
                                'Promo code end time must be after its start time.',
                            );
                        }

                        if (! is_string($promotion['code'] ?? null)) {
                            continue;
                        }

                        $existingCode = $event->ticketPromotions()
                            ->where('code', $promotion['code'])
                            ->when(
                                is_numeric($promotion['id'] ?? null),
                                fn ($query) => $query->whereKeyNot((int) $promotion['id']),
                            )
                            ->exists();

                        if ($existingCode) {
                            $validator->errors()->add(
                                "promotions.{$index}.code",
                                'This promo code already exists for the event.',
                            );
                        }
                    }
                }
            },
        ];
    }
}
