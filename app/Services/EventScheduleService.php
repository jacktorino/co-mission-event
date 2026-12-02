<?php

namespace App\Services;

use App\Models\Event;
use App\Models\EventSession;
use App\Models\Speaker;
use App\Models\Venue;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type SessionSpeakerInput array{name: string, affiliation?: string|null}
 * @phpstan-type SessionInput array{
 *     id?: int|string|null,
 *     title: string,
 *     description?: string|null,
 *     starts_at: string,
 *     ends_at: string,
 *     track?: string|null,
 *     session_category?: string|null,
 *     capacity?: int|string|null,
 *     venue_id?: int|string|null,
 *     speaker_ids?: array<int, int|string>|null,
 *     speakers?: array<int, SessionSpeakerInput>|null
 * }
 * @phpstan-type PlannedSession array{
 *     id: int|null,
 *     title: string,
 *     description: string|null,
 *     day_date: string,
 *     track: string|null,
 *     session_category: string|null,
 *     starts_at: Carbon,
 *     ends_at: Carbon,
 *     capacity: int|null,
 *     venue_id: int|null,
 *     speakers: array<int, array{name: string, affiliation: string|null}>,
 *     speaker_ids: array<int, int>,
 *     uses_speaker_profiles: bool,
 *     sort_order: int
 * }
 */
class EventScheduleService
{
    /**
     * @param  array<int, SessionInput>  $sessions
     * @param  array<int, array{id?: int|string|null, date: string, title: string, description?: string|null, sort_order?: int|string|null}>|null  $days
     */
    public function update(
        Event $event,
        array $sessions,
        ?array $days,
        EventAvailabilityService $availability,
    ): ?string {
        return DB::transaction(function () use ($event, $sessions, $days, $availability): ?string {
            $lockedEvent = Event::query()->lockForUpdate()->findOrFail($event->id);
            $existingSessions = $lockedEvent->eventSessions()
                ->with(['registrations:id', 'presenters:id'])
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');
            $speakerIds = collect($sessions)
                ->flatMap(fn (array $session): array => array_map(
                    'intval',
                    $session['speaker_ids'] ?? [],
                ))
                ->unique()
                ->values();
            $speakersById = Speaker::query()
                ->where('organization_id', $lockedEvent->organization_id)
                ->whereIn('id', $speakerIds)
                ->get()
                ->keyBy('id');
            $venueIds = collect($sessions)
                ->pluck('venue_id')
                ->filter()
                ->map(fn (int|string $id): int => (int) $id)
                ->unique()
                ->values();
            $venuesById = $lockedEvent->venues()
                ->whereIn('venues.id', $venueIds)
                ->get(['venues.id', 'venues.capacity'])
                ->keyBy('id');
            $errors = [];
            $plannedSessions = $this->planSessions(
                $lockedEvent,
                $sessions,
                $speakersById,
                $venuesById,
                $errors,
            );

            $this->validateScheduleConflicts(
                $plannedSessions,
                $availability->bookingsForOrganization(
                    (int) $lockedEvent->organization_id,
                    $lockedEvent->id,
                ),
                $availability,
                $errors,
            );
            $this->validateExistingBookings($existingSessions, $plannedSessions, $errors);

            if ($errors !== []) {
                throw ValidationException::withMessages($errors);
            }

            $changeSummary = $this->summarizeChanges($existingSessions, $plannedSessions);
            $retainedIds = [];

            foreach ($plannedSessions as $plannedSession) {
                $sessionId = $plannedSession['id'];
                $sessionSpeakerIds = $plannedSession['speaker_ids'];
                unset($plannedSession['id']);
                unset($plannedSession['speaker_ids'], $plannedSession['uses_speaker_profiles']);

                if ($sessionId !== null) {
                    $existingSession = $existingSessions->get($sessionId);

                    if ($existingSession === null) {
                        throw ValidationException::withMessages([
                            'sessions' => 'A selected session no longer exists. Reload the schedule and try again.',
                        ]);
                    }

                    $existingSession->fill($plannedSession)->save();
                    $this->syncPresenters($existingSession, $sessionSpeakerIds);
                    $retainedIds[] = $sessionId;

                    continue;
                }

                $createdSession = $lockedEvent->eventSessions()->create($plannedSession);
                $this->syncPresenters($createdSession, $sessionSpeakerIds);
                $retainedIds[] = $createdSession->id;
            }

            $lockedEvent->eventSessions()
                ->whereNotIn('id', $retainedIds)
                ->delete();

            if ($days !== null) {
                $this->syncScheduleDays($lockedEvent, $days);
            }

            return $changeSummary;
        });
    }

    /**
     * @param  array<int, array{id?: int|string|null, date: string, title: string, description?: string|null, sort_order?: int|string|null}>  $days
     */
    private function syncScheduleDays(Event $event, array $days): void
    {
        $retainedIds = [];

        foreach ($days as $index => $dayData) {
            $dayId = isset($dayData['id']) ? (int) $dayData['id'] : null;
            $attributes = [
                'day_date' => Carbon::parse($dayData['date'], $event->timezone)->toDateString(),
                'title' => trim($dayData['title']),
                'description' => trim((string) ($dayData['description'] ?? '')) ?: null,
                'sort_order' => isset($dayData['sort_order'])
                    ? (int) $dayData['sort_order']
                    : $index,
            ];

            if ($dayId !== null) {
                $day = $event->scheduleDays()->whereKey($dayId)->firstOrFail();
                $day->update($attributes);
                $retainedIds[] = $day->id;

                continue;
            }

            $day = $event->scheduleDays()->create($attributes);
            $retainedIds[] = $day->id;
        }

        $event->scheduleDays()
            ->whereNotIn('id', $retainedIds)
            ->delete();
    }

    /**
     * @param  Collection<int, EventSession>  $existingSessions
     * @param  array<int, PlannedSession>  $plannedSessions
     */
    private function summarizeChanges(
        Collection $existingSessions,
        array $plannedSessions,
    ): ?string {
        $plannedById = collect($plannedSessions)
            ->filter(fn (array $session): bool => $session['id'] !== null)
            ->keyBy('id');
        $changes = [];

        foreach ($plannedSessions as $planned) {
            if ($planned['id'] === null) {
                $changes[] = "Added: {$planned['title']}";

                continue;
            }

            $existing = $existingSessions->get($planned['id']);

            if ($existing === null) {
                continue;
            }

            $oldPresenterIds = $existing->presenters
                ->pluck('id')
                ->map(fn (int|string $id): int => (int) $id)
                ->sort()
                ->values()
                ->all();
            $newPresenterIds = collect($planned['speaker_ids'])
                ->sort()
                ->values()
                ->all();
            $speakerDataChanged = $planned['uses_speaker_profiles']
                ? $oldPresenterIds !== $newPresenterIds
                : ($existing->speakers ?? []) !== $planned['speakers'];

            if (
                $existing->title !== $planned['title']
                || $existing->description !== $planned['description']
                || $existing->day_date->toDateString() !== $planned['day_date']
                || $existing->track !== $planned['track']
                || $existing->session_category !== $planned['session_category']
                || ! $existing->starts_at->equalTo($planned['starts_at'])
                || ! $existing->ends_at->equalTo($planned['ends_at'])
                || $existing->capacity !== $planned['capacity']
                || $existing->venue_id !== $planned['venue_id']
                || $speakerDataChanged
                || $existing->sort_order !== $planned['sort_order']
            ) {
                $changes[] = "Updated: {$planned['title']}";
            }
        }

        foreach ($existingSessions as $existing) {
            if ($plannedById->get($existing->id) === null) {
                $changes[] = "Removed: {$existing->title}";
            }
        }

        if ($changes === []) {
            return null;
        }

        $visibleChanges = array_slice($changes, 0, 20);
        $remainingCount = count($changes) - count($visibleChanges);

        if ($remainingCount > 0) {
            $visibleChanges[] = "{$remainingCount} additional session changes.";
        }

        return implode("\n", $visibleChanges);
    }

    /**
     * @param  array<int, SessionInput>  $sessions
     * @param  Collection<int, Speaker>  $speakersById
     * @param  Collection<int, Venue>  $venuesById
     * @param  array<string, string>  $errors
     * @return array<int, PlannedSession>
     */
    private function planSessions(
        Event $event,
        array $sessions,
        Collection $speakersById,
        Collection $venuesById,
        array &$errors,
    ): array {
        $plannedSessions = [];

        foreach ($sessions as $index => $sessionData) {
            $startsAtLocal = Carbon::parse($sessionData['starts_at'], $event->timezone);
            $endsAtLocal = Carbon::parse($sessionData['ends_at'], $event->timezone);
            $startsAt = $startsAtLocal->copy()->utc();
            $endsAt = $endsAtLocal->copy()->utc();
            $track = trim($sessionData['track'] ?? '');
            $sessionCategory = trim($sessionData['session_category'] ?? '');
            $speakerIds = array_values(array_unique(array_map(
                'intval',
                $sessionData['speaker_ids'] ?? [],
            )));
            $venueId = isset($sessionData['venue_id'])
                ? (int) $sessionData['venue_id']
                : null;
            $speakerProfiles = [];

            foreach ($speakerIds as $speakerId) {
                $speaker = $speakersById->get($speakerId);

                if ($speaker === null) {
                    $errors["sessions.{$index}.speaker_ids"] = 'Choose speakers from your organization.';

                    continue;
                }

                $speakerProfiles[] = [
                    'name' => $speaker->name,
                    'affiliation' => $speaker->affiliation,
                ];
            }

            $usesSpeakerProfiles = array_key_exists('speaker_ids', $sessionData);
            $speakers = $usesSpeakerProfiles
                ? $speakerProfiles
                : array_map(
                    fn (array $speaker): array => [
                        'name' => trim($speaker['name']),
                        'affiliation' => isset($speaker['affiliation'])
                            ? trim($speaker['affiliation'])
                            : null,
                    ],
                    $sessionData['speakers'] ?? [],
                );

            if (! $endsAt->gt($startsAt)) {
                $errors["sessions.{$index}.ends_at"] = 'The session end must be after its start.';
            }

            if ($startsAt->lt($event->starts_at)) {
                $errors["sessions.{$index}.starts_at"] = 'A session cannot start before the event.';
            }

            if ($event->ends_at !== null && $endsAt->gt($event->ends_at)) {
                $errors["sessions.{$index}.ends_at"] = 'A session cannot end after the event.';
            }

            $venue = $venueId === null ? null : $venuesById->get($venueId);

            if ($venueId !== null && ! $venue instanceof Venue) {
                $errors["sessions.{$index}.venue_id"] = 'Choose a venue assigned to this event.';
            } elseif (
                $venue instanceof Venue
                && $venue->capacity !== null
                && isset($sessionData['capacity'])
                && (int) $sessionData['capacity'] > $venue->capacity
            ) {
                $errors["sessions.{$index}.capacity"] = 'Session capacity cannot exceed the assigned venue capacity.';
            }

            $plannedSessions[] = [
                'id' => isset($sessionData['id']) ? (int) $sessionData['id'] : null,
                'title' => trim($sessionData['title']),
                'description' => $sessionData['description'] ?? null,
                'day_date' => $startsAtLocal->toDateString(),
                'track' => $track === '' ? null : $track,
                'session_category' => $sessionCategory === '' ? null : $sessionCategory,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'capacity' => isset($sessionData['capacity'])
                    ? (int) $sessionData['capacity']
                    : null,
                'venue_id' => $venueId,
                'speakers' => $speakers,
                'speaker_ids' => $speakerIds,
                'uses_speaker_profiles' => $usesSpeakerProfiles,
                'sort_order' => $index,
            ];
        }

        return $plannedSessions;
    }

    /**
     * @param  array<int, PlannedSession>  $sessions
     * @param  array<int, array{
     *     venue_id: int|null,
     *     venue_name: string|null,
     *     starts_at: string,
     *     ends_at: string
     * }>  $bookings
     * @param  array<string, string>  $errors
     */
    private function validateScheduleConflicts(
        array $sessions,
        array $bookings,
        EventAvailabilityService $availability,
        array &$errors,
    ): void {
        foreach ($sessions as $index => $session) {
            if (
                $session['venue_id'] !== null
                && $availability->overlapsBooking(
                    $bookings,
                    [$session['venue_id']],
                    null,
                    $session['starts_at'],
                    $session['ends_at'],
                )
            ) {
                $errors["sessions.{$index}.starts_at"] = 'This venue is already booked during this session.';
            }

            for ($otherIndex = $index + 1; $otherIndex < count($sessions); $otherIndex++) {
                $otherSession = $sessions[$otherIndex];

                if (! $this->sessionsOverlap($session, $otherSession)) {
                    continue;
                }

                if (
                    $session['venue_id'] !== null
                    && $session['venue_id'] === $otherSession['venue_id']
                ) {
                    $errors["sessions.{$otherIndex}.starts_at"] = 'This venue is already booked during this session.';
                }

                $speakerNames = collect($session['speakers'])
                    ->pluck('name')
                    ->map(fn (string $name): string => mb_strtolower(trim($name)))
                    ->filter()
                    ->all();
                $sharedSpeaker = collect($otherSession['speakers'])
                    ->pluck('name')
                    ->map(fn (string $name): string => mb_strtolower(trim($name)))
                    ->intersect($speakerNames)
                    ->isNotEmpty();

                $sharedProfile = array_intersect(
                    $session['speaker_ids'],
                    $otherSession['speaker_ids'],
                ) !== [];

                if ($sharedSpeaker && (! $session['uses_speaker_profiles'] || ! $otherSession['uses_speaker_profiles'])) {
                    $sharedProfile = true;
                }

                if ($sharedProfile) {
                    $speakerField = $otherSession['uses_speaker_profiles']
                        ? 'speaker_ids'
                        : 'speakers';
                    $errors["sessions.{$otherIndex}.{$speakerField}"] = 'A speaker cannot be assigned to overlapping sessions.';
                }
            }
        }
    }

    /**
     * @param  Collection<int, EventSession>  $existingSessions
     * @param  array<int, PlannedSession>  $plannedSessions
     * @param  array<string, string>  $errors
     */
    private function validateExistingBookings(
        Collection $existingSessions,
        array $plannedSessions,
        array &$errors,
    ): void {
        $plannedById = collect($plannedSessions)
            ->filter(fn (array $session): bool => $session['id'] !== null)
            ->keyBy('id');
        $inputIndexById = collect($plannedSessions)
            ->filter(fn (array $session): bool => $session['id'] !== null)
            ->mapWithKeys(fn (array $session, int $index): array => [$session['id'] => $index]);
        $registrationsBySession = [];

        foreach ($existingSessions as $session) {
            $planned = $plannedById->get($session->id);
            $registrationCount = $session->registrations->count();

            if ($planned === null) {
                if ($registrationCount > 0) {
                    $errors['sessions'] = 'Sessions with attendee bookings cannot be removed.';
                }

                continue;
            }

            if (
                $planned['capacity'] !== null
                && $registrationCount > $planned['capacity']
            ) {
                $index = $inputIndexById->get($session->id);
                $errors["sessions.{$index}.capacity"] = 'Capacity cannot be lower than the number of existing bookings.';
            }

            foreach ($session->registrations as $registration) {
                $registrationsBySession[$registration->id][] = $session->id;
            }
        }

        foreach ($registrationsBySession as $sessionIds) {
            for ($index = 0; $index < count($sessionIds); $index++) {
                $first = $plannedById->get($sessionIds[$index]);

                if ($first === null) {
                    continue;
                }

                for ($otherIndex = $index + 1; $otherIndex < count($sessionIds); $otherIndex++) {
                    $second = $plannedById->get($sessionIds[$otherIndex]);

                    if ($second !== null && $this->sessionsOverlap($first, $second)) {
                        $inputIndex = $inputIndexById->get($sessionIds[$otherIndex]);
                        $errors["sessions.{$inputIndex}.starts_at"] = 'This change conflicts with an attendee’s existing session bookings.';
                    }
                }
            }
        }
    }

    /**
     * @param  PlannedSession  $first
     * @param  PlannedSession  $second
     */
    private function sessionsOverlap(array $first, array $second): bool
    {
        return $first['starts_at']->lt($second['ends_at'])
            && $first['ends_at']->gt($second['starts_at']);
    }

    /**
     * @param  array<int, int>  $speakerIds
     */
    private function syncPresenters(EventSession $session, array $speakerIds): void
    {
        $session->presenters()->sync(
            collect($speakerIds)
                ->values()
                ->mapWithKeys(fn (int $speakerId, int $index): array => [
                    $speakerId => ['sort_order' => $index],
                ])
                ->all(),
        );
    }
}
