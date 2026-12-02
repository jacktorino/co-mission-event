<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateEventProgramDesignRequest;
use App\Models\Event;
use App\Models\EventProgramVersion;
use App\Models\EventScheduleDay;
use App\Models\EventSession;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class EventProgramDesignerController extends Controller
{
    public function edit(Request $request, Event $event): Response
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        $design = $event->programDesign;
        $design?->load(['publishedVersion.publisher', 'versions.publisher']);
        $schedule = $event->eventSessions()
            ->with(['presenters:id,name', 'venue:id,name'])
            ->orderBy('day_date')
            ->orderBy('sort_order')
            ->get()
            ->map(fn (EventSession $session): array => [
                'id' => $session->id,
                'title' => $session->title,
                'description' => $session->description,
                'day_date' => $session->day_date->toDateString(),
                'starts_at' => $session->starts_at->copy()->setTimezone($event->timezone)->format('H:i'),
                'ends_at' => $session->ends_at->copy()->setTimezone($event->timezone)->format('H:i'),
                'category' => $session->session_category,
                'track' => $session->track,
                'presenters' => $session->presenters->pluck('name')->values()->all(),
                'venue' => $session->venue?->name,
            ])
            ->values()
            ->all();
        $scheduleDays = $event->scheduleDays()
            ->get()
            ->map(fn (EventScheduleDay $day): array => [
                'id' => $day->id,
                'date' => $day->day_date->toDateString(),
                'title' => $day->title,
                'description' => $day->description,
            ])
            ->values()
            ->all();
        if ($scheduleDays === []) {
            $scheduleDays = collect($schedule)
                ->unique('day_date')
                ->values()
                ->map(fn (array $day, int $index): array => [
                    'id' => $index + 1,
                    'date' => $day['day_date'],
                    'title' => 'Day '.($index + 1),
                    'description' => null,
                ])
                ->all();
        }
        $scheduleFingerprint = hash('sha256', json_encode($schedule, JSON_THROW_ON_ERROR));
        $unpublishedChanges = $design?->publishedVersion !== null
            && json_encode($design->publishedVersion->document) !== json_encode($design->document);
        $versionHistory = [];

        if ($design !== null) {
            foreach ($design->versions as $version) {
                $versionHistory[] = [
                    'id' => $version->id,
                    'version_number' => $version->version_number,
                    'name' => $version->name,
                    'page_size' => $version->page_size,
                    'orientation' => $version->orientation,
                    'published_at' => $version->published_at?->toIso8601String(),
                    'published_by' => $version->publisher?->name,
                    'document' => $version->document,
                ];
            }
        }

        $scheduleChanged = false;

        if ($design !== null && ($design->document['schedule_fingerprint'] ?? null) !== $scheduleFingerprint) {
            $pages = $design->document['pages'] ?? [];

            if (is_array($pages)) {
                foreach ($pages as $page) {
                    if (! is_array($page) || ! is_array($page['elements'] ?? null)) {
                        continue;
                    }

                    foreach ($page['elements'] as $element) {
                        if (is_array($element) && isset($element['content']) && is_array($element['content']) && isset($element['content']['binding'])) {
                            $scheduleChanged = true;

                            break 2;
                        }
                    }
                }
            }
        }

        return Inertia::render('events/program-designer', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'timezone' => $event->timezone,
                'venue' => $event->venue,
            ],
            'design' => $design?->only([
                'id',
                'name',
                'page_size',
                'orientation',
                'document',
                'published_version_id',
            ]),
            'versionHistory' => $versionHistory,
            'schedule' => $schedule,
            'scheduleDays' => $scheduleDays,
            'scheduleFingerprint' => $scheduleFingerprint,
            'scheduleChanged' => $scheduleChanged,
            'unpublishedChanges' => $unpublishedChanges,
        ]);
    }

    public function update(
        UpdateEventProgramDesignRequest $request,
        Event $event,
    ): RedirectResponse {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        $data = $request->validated();

        $event->programDesign()->updateOrCreate(
            ['event_id' => $event->id],
            $data,
        );

        return back()->with('success', 'Program design saved.');
    }

    public function publish(Request $request, Event $event): RedirectResponse
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);

        DB::transaction(function () use ($request, $event): void {
            $design = $event->programDesign()->lockForUpdate()->firstOrFail();
            $versionNumber = ((int) EventProgramVersion::query()
                ->where('event_program_design_id', $design->id)
                ->max('version_number')) + 1;
            $version = $design->versions()->create([
                'version_number' => $versionNumber,
                'name' => $design->name,
                'page_size' => $design->page_size,
                'orientation' => $design->orientation,
                'document' => $design->document,
                'published_at' => now(),
                'published_by' => $request->user()->id,
            ]);
            $design->update(['published_version_id' => $version->id]);
        });

        return back()->with('success', 'Published program updated.');
    }

    public function unpublish(Request $request, Event $event): RedirectResponse
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        $event->programDesign()->update(['published_version_id' => null]);

        return back()->with('success', 'Program unpublished from the public event page.');
    }

    public function restore(Request $request, Event $event, EventProgramVersion $version): RedirectResponse
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        abort_unless($version->design?->event_id === $event->id, 404);

        $event->programDesign()->updateOrCreate(
            ['event_id' => $event->id],
            [
                'name' => $version->name,
                'page_size' => $version->page_size,
                'orientation' => $version->orientation,
                'document' => $version->document,
            ],
        );

        return back()->with('success', "Version {$version->version_number} restored to the working version.");
    }

    private function ensureEventBelongsToOrganization(User $user, Event $event): void
    {
        abort_unless($user->canManageEvent($event, 'manage_event_features'), 403);
    }
}
