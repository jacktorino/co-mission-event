<?php

namespace App\Services;

use App\Models\Event;
use App\Models\EventSession;
use App\Models\Registration;
use App\Models\Speaker;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EventSessionRegistrationService
{
    /**
     * @param  array<int, int>  $sessionIds
     */
    public function reserve(Event $event, Registration $registration, array $sessionIds): void
    {
        $sessionIds = array_values(array_unique(array_map('intval', $sessionIds)));

        DB::transaction(function () use ($event, $registration, $sessionIds): void {
            $lockedEvent = Event::query()->lockForUpdate()->findOrFail($event->id);
            $lockedRegistration = $lockedEvent->registrations()
                ->lockForUpdate()
                ->findOrFail($registration->id);
            $sessions = $lockedEvent->eventSessions()
                ->whereIn('id', $sessionIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($sessions->count() !== count($sessionIds)) {
                throw ValidationException::withMessages([
                    'session_ids' => 'Choose sessions belonging to this event.',
                ]);
            }

            $sessionsByStart = $sessions->sortBy('starts_at')->values();

            for ($index = 0; $index < $sessionsByStart->count(); $index++) {
                $session = $sessionsByStart[$index];

                if ($session->starts_at->isPast()) {
                    throw ValidationException::withMessages([
                        'session_ids' => 'Sessions that have already started cannot be booked.',
                    ]);
                }

                for ($otherIndex = $index + 1; $otherIndex < $sessionsByStart->count(); $otherIndex++) {
                    $otherSession = $sessionsByStart[$otherIndex];

                    if (
                        $session->starts_at->lt($otherSession->ends_at)
                        && $session->ends_at->gt($otherSession->starts_at)
                    ) {
                        throw ValidationException::withMessages([
                            'session_ids' => 'Choose sessions that do not overlap.',
                        ]);
                    }
                }

                if (
                    $session->capacity !== null
                    && $session->registrations()
                        ->where('registrations.id', '!=', $lockedRegistration->id)
                        ->count() >= $session->capacity
                ) {
                    throw ValidationException::withMessages([
                        'session_ids' => "{$session->title} is full. Choose another session.",
                    ]);
                }
            }

            $lockedRegistration->eventSessions()->sync($sessionIds);
        });
    }

    public function release(Registration $registration): void
    {
        $registration->eventSessions()->detach();
    }

    /**
     * @return array<int, array{
     *     id: int,
     *     title: string,
     *     description: string|null,
     *     day_date: string,
     *     track: string|null,
     *     starts_at: string,
     *     ends_at: string,
     *     capacity: int|null,
     *     venue: array{
     *         id: int,
     *         name: string,
     *         type: string,
     *         address: string|null,
     *         capacity: int|null,
     *         seating_arrangement: string|null,
     *         facilities: array<int, string>,
     *         map_url: string|null,
     *         map_image_url: string|null,
     *         meeting_url: string|null
     *     }|null,
     *     registered_count: int,
     *     is_selected: bool,
     *     is_available: bool,
     *     speakers: array<int, array{
     *         id: int|null,
     *         name: string,
     *         affiliation: string|null,
     *         biography: string|null,
     *         photo_url: string|null
     *     }>
     * }>
     */
    public function attendeeOptions(Event $event, Registration $registration): array
    {
        $selectedIds = $registration->eventSessions()
            ->pluck('event_sessions.id')
            ->map(fn (int|string $id): int => (int) $id)
            ->all();

        return $event->eventSessions()
            ->with(['presenters', 'venue'])
            ->withCount('registrations')
            ->orderBy('day_date')
            ->orderBy('starts_at')
            ->orderBy('sort_order')
            ->get()
            ->map(function (EventSession $session) use ($selectedIds, $registration): array {
                $isSelected = in_array($session->id, $selectedIds, true);

                return [
                    'id' => $session->id,
                    'title' => $session->title,
                    'description' => $session->description,
                    'day_date' => $session->day_date->toDateString(),
                    'track' => $session->track,
                    'starts_at' => $session->starts_at->toIso8601String(),
                    'ends_at' => $session->ends_at->toIso8601String(),
                    'capacity' => $session->capacity,
                    'venue' => $session->venue?->attendeeData(
                        $registration->status === 'confirmed' && $isSelected,
                    ),
                    'registered_count' => $session->registrations_count,
                    'is_selected' => $isSelected,
                    'is_available' => $isSelected
                        || $session->capacity === null
                        || $session->registrations_count < $session->capacity,
                    'speakers' => $session->presenters->isEmpty()
                        ? collect($session->speakers ?? [])
                            ->map(fn (array $speaker): array => [
                                'id' => null,
                                'name' => $speaker['name'],
                                'affiliation' => $speaker['affiliation'] ?? null,
                                'biography' => null,
                                'photo_url' => null,
                            ])
                            ->all()
                        : $session->presenters
                            ->map(fn (Speaker $speaker): array => $speaker->profileData())
                            ->all(),
                ];
            })
            ->all();
    }
}
