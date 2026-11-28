<?php

namespace App\Services;

use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class EventAttendeeImportService
{
    /**
     * @param  array<int, array{name: string, email: string}>  $attendees
     * @return array{imported: int, waitlisted: int, skipped: int}
     */
    public function import(Event $event, array $attendees, User $actor): array
    {
        return DB::transaction(function () use ($event, $attendees, $actor): array {
            $lockedEvent = Event::query()
                ->lockForUpdate()
                ->findOrFail($event->id);
            $existingEmails = [];

            foreach ($lockedEvent->registrations()->whereNotNull('email')->pluck('email') as $email) {
                if (is_string($email)) {
                    $existingEmails[Str::lower($email)] = true;
                }
            }

            $confirmedCount = $lockedEvent->registrations()
                ->whereIn('status', ['confirmed', 'pending'])
                ->count();
            $imported = 0;
            $waitlisted = 0;
            $skipped = 0;
            $now = now();

            foreach ($attendees as $attendee) {
                $email = Str::lower(trim($attendee['email']));

                if (isset($existingEmails[$email])) {
                    $skipped++;

                    continue;
                }

                $status = $lockedEvent->capacity === null
                    || $confirmedCount < $lockedEvent->capacity
                    ? 'confirmed'
                    : 'waitlisted';

                if ($status === 'confirmed') {
                    $confirmedCount++;
                } else {
                    $waitlisted++;
                }

                $lockedEvent->registrations()->create([
                    'name' => trim($attendee['name']),
                    'email' => $email,
                    'status' => $status,
                    'qr_token' => Str::random(48),
                    'answers' => [],
                    'registered_at' => $now,
                    'history' => [[
                        'status' => $status,
                        'changed_at' => $now->toIso8601String(),
                        'note' => 'Imported by an organizer.',
                        'changed_by' => $actor->id,
                    ]],
                ]);

                $existingEmails[$email] = true;
                $imported++;
            }

            return [
                'imported' => $imported,
                'waitlisted' => $waitlisted,
                'skipped' => $skipped,
            ];
        });
    }
}
