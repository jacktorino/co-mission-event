<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\Organization;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Organizer Home page.
     * Displays the event category selection screen.
     */
    public function index(): Response
    {
        return Inertia::render('dashboard', [
            'templates' => config('event_templates'),
            'categories' => EventCategory::where('is_active', true)
                ->orderBy('sort_order')
                ->with([
                    'types' => fn ($q) => $q
                        ->where('template', '!=', 'general')
                        ->orderBy('id')
                        ->select('id', 'category_id', 'name', 'slug', 'template'),
                ])
                ->get([
                    'id',
                    'name',
                    'slug',
                    'icon',
                    'color',
                    'image',
                ])
                ->map(function ($category): array {
                    return [
                        'id' => $category->id,
                        'name' => $category->name,
                        'slug' => $category->slug,
                        'color' => $category->color,
                        'image' => $category->image,
                        'types' => $category->types->map(function ($type): array {
                            return [
                                'id' => $type->id,
                                'category_id' => $type->category_id,
                                'name' => $type->name,
                                'slug' => $type->slug,
                                'template' => $type->template,
                            ];
                        })->all(),
                    ];
                })->all(),
        ]);
    }

    public function calendar(Request $request): Response
    {
        $validated = $request->validate([
            'month' => ['nullable', 'date_format:Y-m'],
        ]);
        $monthStart = CarbonImmutable::parse(
            $validated['month'] ?? now()->format('Y-m'),
            config('app.timezone'),
        )->startOfMonth();
        $rangeStart = $monthStart->subDay();
        $rangeEnd = $monthStart->endOfMonth()->addDay();
        $user = $request->user();
        $organizationId = $user->organization_id;
        $canViewOrganizationEvents = $user->isPlatformAdmin()
            || in_array($user->organization_role, ['owner', 'admin'], true)
            || ($organizationId !== null && (
                $user->hasOrganizationPermission('view_events')
                || collect(Organization::EVENT_PERMISSIONS)
                    ->contains(fn (string $permission): bool => $user->hasOrganizationPermission($permission))
            ));

        $events = Event::query()
            ->with(['type.category', 'venues'])
            ->where('starts_at', '<=', $rangeEnd)
            ->where(function ($query) use ($rangeStart): void {
                $query->where('starts_at', '>=', $rangeStart)
                    ->orWhere('ends_at', '>=', $rangeStart);
            })
            ->where(function ($query) use ($user, $organizationId, $canViewOrganizationEvents): void {
                if ($user->isPlatformAdmin()) {
                    return;
                }

                if ($canViewOrganizationEvents && $organizationId !== null) {
                    $query->where('organization_id', $organizationId);

                    return;
                }

                $query->where(function ($assignedEvents) use ($user): void {
                    $assignedEvents->where('organizer_id', $user->id)
                        ->orWhereHas('users', fn ($assignedUsers) => $assignedUsers->whereKey($user->id));
                });
            })
            ->orderBy('starts_at')
            ->get()
            ->map(function (Event $event): array {
                $start = $event->starts_at->timezone($event->timezone);
                $end = $event->ends_at?->timezone($event->timezone);

                return [
                    'id' => $event->id,
                    'title' => $event->title,
                    'status' => $event->status,
                    'starts_at' => $event->starts_at->toIso8601String(),
                    'ends_at' => $event->ends_at?->toIso8601String(),
                    'timezone' => $event->timezone,
                    'start_date' => $start->toDateString(),
                    'end_date' => ($end ?? $start)->toDateString(),
                    'venue' => $event->venues->pluck('name')->join(', ') ?: $event->venue,
                    'category_color' => $event->type?->category?->color,
                ];
            })
            ->values();

        return Inertia::render('event-calendar', [
            'month' => $monthStart->format('Y-m'),
            'events' => $events,
        ]);
    }

    /**
     * My Events page.
     * Displays events created by the logged-in organizer.
     */
    public function myEvents(Request $request): Response
    {
        $user = $request->user();
        $organizationId = $user->organization_id;
        $canViewOrganizationEvents = $user->isPlatformAdmin()
            || in_array($user->organization_role, ['owner', 'admin'], true)
            || ($organizationId !== null && (
                $user->hasOrganizationPermission('view_events')
                || collect(Organization::EVENT_PERMISSIONS)
                    ->contains(fn (string $permission): bool => $user->hasOrganizationPermission($permission))
            ));
        $requestedStatus = $request->query('status');
        $activeStatus = is_string($requestedStatus)
            && in_array($requestedStatus, ['draft', 'published', 'archived'], true)
                ? $requestedStatus
                : 'all';
        $events = Event::query()
            ->with(['type.category'])
            ->where(function ($query) use ($user, $organizationId, $canViewOrganizationEvents): void {
                if ($user->isPlatformAdmin()) {
                    return;
                }

                if ($canViewOrganizationEvents && $organizationId !== null) {
                    $query->where('organization_id', $organizationId);
                } else {
                    $query->where(function ($assignedEvents) use ($user): void {
                        $assignedEvents->where('organizer_id', $user->id)
                            ->orWhereHas('users', fn ($assignedUsers) => $assignedUsers->whereKey($user->id));
                    });
                }
            });

        $statusCounts = (clone $events)
            ->reorder()
            ->selectRaw('status, count(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        if ($activeStatus !== 'all') {
            $events->where('status', $activeStatus);
        }

        return Inertia::render('my-events', [
            'events' => $events
                ->latest()
                ->paginate(12)
                ->through(fn (Event $event): array => [
                    'id' => $event->id,
                    'can_edit' => $user->canManageEvent($event, 'manage_event_features'),
                    'can_manage_registrations' => $user->canManageEvent($event, 'manage_registrations'),
                    'can_manage_attendees' => $user->canManageEvent($event, 'manage_attendees'),
                    'can_manage_schedule' => $user->canManageEvent($event, 'manage_schedule'),
                    'can_manage_tickets' => $user->canManageEvent($event, 'manage_tickets'),
                    'can_check_in' => $user->canManageEvent($event, 'manage_checkins'),
                    'slug' => $event->slug,
                    'title' => $event->title,
                    'description' => $event->description,
                    'status' => $event->status,
                    'starts_at' => $event->starts_at->toIso8601String(),
                    'ends_at' => $event->ends_at?->toIso8601String(),
                    'timezone' => $event->timezone,
                    'venue' => $event->venue,
                    'capacity' => $event->capacity,
                    'visibility' => $event->visibility,
                    'custom_type' => $event->custom_type,
                    'event_type' => $event->type?->name,
                    'category_color' => $event->type?->category?->color,
                    'banner_url' => $event->banner_path
                        ? Storage::disk('public')->url($event->banner_path)
                        : null,
                    'gallery_urls' => collect($event->gallery_paths ?? [])
                        ->map(fn (string $path): string => Storage::disk('public')->url($path))
                        ->all(),
                    'public_url' => route('events.show', $event->slug),
                ]),
            'statusCounts' => $statusCounts,
            'activeStatus' => $activeStatus,
            'canManageEvents' => $user->hasOrganizationPermission('manage_events'),
        ]);
    }
}
