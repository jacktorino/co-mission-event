<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateEventScheduleRequest;
use App\Models\Event;
use App\Models\EventScheduleDay;
use App\Models\EventSession;
use App\Models\Speaker;
use App\Models\User;
use App\Services\AttendeeNotificationService;
use App\Services\EventAvailabilityService;
use App\Services\EventScheduleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventScheduleController extends Controller
{
    public function edit(
        Request $request,
        Event $event,
        EventAvailabilityService $availability,
    ): Response {
        $this->ensureEventBelongsToOrganization($request, $event);

        return Inertia::render('events/schedule', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'timezone' => $event->timezone,
                'starts_at' => $event->starts_at
                    ->copy()
                    ->setTimezone($event->timezone)
                    ->format('Y-m-d\TH:i'),
                'days' => $event->scheduleDays()
                    ->orderBy('sort_order')
                    ->get()
                    ->map(fn (EventScheduleDay $day): array => [
                        'id' => $day->id,
                        'date' => $day->day_date->toDateString(),
                        'title' => $day->title,
                        'description' => $day->description ?? '',
                        'sort_order' => $day->sort_order,
                    ])
                    ->all(),
                'sessions' => $event->eventSessions()
                    ->with('presenters:id,name,affiliation,biography,photo_path')
                    ->with('venue:id,name,type,capacity')
                    ->orderBy('day_date')
                    ->orderBy('starts_at')
                    ->orderBy('sort_order')
                    ->get()
                    ->map(fn (EventSession $session): array => [
                        'id' => $session->id,
                        'title' => $session->title,
                        'description' => $session->description,
                        'starts_at' => $session->starts_at
                            ->copy()
                            ->setTimezone($event->timezone)
                            ->format('Y-m-d\TH:i'),
                        'ends_at' => $session->ends_at
                            ->copy()
                            ->setTimezone($event->timezone)
                            ->format('Y-m-d\TH:i'),
                        'track' => $session->track ?? '',
                        'session_category' => $session->session_category ?? '',
                        'capacity' => $session->capacity,
                        'venue_id' => $session->venue_id,
                        'speaker_ids' => $session->presenters
                            ->pluck('id')
                            ->all(),
                    ])
                    ->all(),
            ],
            'availabilityBookings' => $availability->bookingsForOrganization(
                (int) $event->organization_id,
                $event->id,
            ),
            'venues' => $event->venues()
                ->orderByPivot('sort_order')
                ->get(['venues.id', 'venues.name', 'venues.type', 'venues.capacity'])
                ->map(fn ($venue): array => [
                    'id' => $venue->id,
                    'name' => $venue->name,
                    'type' => $venue->type,
                    'capacity' => $venue->capacity,
                ])
                ->all(),
            'speakers' => Speaker::query()
                ->where('organization_id', $request->user()->organization_id)
                ->orderBy('name')
                ->get()
                ->map(fn (Speaker $speaker): array => $speaker->profileData())
                ->all(),
        ]);
    }

    public function update(
        UpdateEventScheduleRequest $request,
        Event $event,
        EventScheduleService $schedule,
        EventAvailabilityService $availability,
        AttendeeNotificationService $notifications,
    ): RedirectResponse {
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $changeSummary = $schedule->update(
            $event,
            $request->validated()['sessions'],
            $request->validated()['days'] ?? null,
            $availability,
        );
        if ($changeSummary !== null) {
            $notifications->sendToEvent(
                $event,
                'schedule_change',
                ['schedule_changes' => $changeSummary],
                $actor->id,
            );
        }

        return redirect()
            ->route('events.schedule.edit', $event)
            ->with('success', 'Event schedule updated.');
    }

    private function ensureEventBelongsToOrganization(Request $request, Event $event): void
    {
        abort_unless(
            $request->user()?->isPlatformAdmin()
                || $event->organization_id === $request->user()?->organization_id,
            404,
        );
    }
}
