<?php

namespace App\Services;

use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketType;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EventCheckinService
{
    public function __construct(private EventCertificateService $certificates) {}

    public function checkIn(
        Event $event,
        Registration $registration,
        User $actor,
        string $entryPoint,
        string $method,
        ?string $deviceScannedAt = null,
    ): bool {
        return DB::transaction(function () use (
            $event,
            $registration,
            $actor,
            $entryPoint,
            $method,
            $deviceScannedAt,
        ): bool {
            $lockedRegistration = $event->registrations()
                ->lockForUpdate()
                ->findOrFail($registration->id);

            if ($lockedRegistration->status !== 'confirmed') {
                throw ValidationException::withMessages([
                    'attendee' => 'Only confirmed attendees can be marked as attended.',
                ]);
            }

            $event->loadMissing('ticketTypes');
            $requiresPaidTicket = $event->ticketTypes->contains(
                static fn (TicketType $ticketType): bool => $ticketType->is_active
                    && $ticketType->price_cents > 0,
            );

            if (
                $requiresPaidTicket
                && $lockedRegistration->ticketOrders()
                    ->where('status', 'paid')
                    ->lockForUpdate()
                    ->first() === null
            ) {
                throw ValidationException::withMessages([
                    'attendee' => 'A verified ticket order is required before checking in.',
                ]);
            }

            if ($lockedRegistration->checked_in_at !== null) {
                return false;
            }

            $checkedInAt = now();
            $lockedRegistration->forceFill(['checked_in_at' => $checkedInAt])->save();
            $this->certificates->issueIfEligible($event, $lockedRegistration, $actor);
            $checkin = $lockedRegistration->checkin()->first();
            $attributes = [
                'scanned_by' => $actor->id,
                'scanned_at' => $checkedInAt,
                'entry_point' => $entryPoint,
                'method' => $method,
                'device_scanned_at' => $deviceScannedAt,
            ];

            if ($checkin !== null) {
                $checkin->update($attributes);

                return true;
            }

            $lockedRegistration->checkin()->create($attributes);

            return true;
        });
    }
}
