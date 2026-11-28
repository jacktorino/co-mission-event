<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateEventScheduleRequest;
use App\Models\Event;
use App\Models\EventSession;
use App\Services\EventScheduleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventScheduleController extends Controller
{
    public function edit(Request $request, Event $event): Response
    {
        $this->ensureEventBelongsToOrganization($request, $event);

        return Inertia::render('events/schedule', [
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'timezone' => $event->timezone,
                'starts_at' => $event->starts_at
                    ->copy()
                    ->setTimezone($event->timezone)
                    ->format('Y-m-d\TH:i'),
                'sessions' => $event->eventSessions()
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
                        'capacity' => $session->capacity,
                        'speakers' => $session->speakers ?? [],
                    ])
                    ->all(),
            ],
        ]);
    }

    public function update(
        UpdateEventScheduleRequest $request,
        Event $event,
        EventScheduleService $schedule,
    ): RedirectResponse {
        $schedule->update($event, $request->validated()['sessions']);

        return redirect()
            ->route('events.schedule.edit', $event)
            ->with('success', 'Event schedule updated.');
    }

    private function ensureEventBelongsToOrganization(Request $request, Event $event): void
    {
        abort_unless(
            $event->organization_id === $request->user()?->organization_id,
            404,
        );
    }
}
