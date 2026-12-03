<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\Organization;
use App\Models\Venue;
use App\Services\EventAvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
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
    public function index(Request $request, EventAvailabilityService $availability): Response
    {
        $organizationId = $request->user()->organization_id;

        return Inertia::render('dashboard', [
            'templates' => config('event_templates'),
            'venues' => $organizationId === null
                ? []
                : Venue::query()
                    ->where('organization_id', $organizationId)
                    ->orderBy('name')
                    ->get(['id', 'name', 'type', 'capacity'])
                    ->map(fn (Venue $venue): array => [
                        'id' => $venue->id,
                        'name' => $venue->name,
                        'type' => $venue->type,
                        'capacity' => $venue->capacity,
                    ])
                    ->all(),
            'availabilityBookings' => $organizationId === null
                ? []
                : $availability->bookingsForOrganization($organizationId),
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
     * Displays events accessible to the logged-in user.
     */
    public function myEvents(Request $request, ?int $eventId = null): Response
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
        $events = Event::query()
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

        $validated = $request->validate([
            'event' => ['nullable', 'integer'],
        ]);
        $canViewOrganizationRegistrationMetrics = $user->hasOrganizationPermission('manage_registrations')
            || $user->hasOrganizationPermission('manage_attendees');
        $eventItemsQuery = (clone $events)
            ->select(['id', 'title', 'status', 'starts_at', 'timezone', 'venue', 'capacity'])
            ->withCount([
                'registrations as confirmed_registrations_count' => fn (Builder $registrations): Builder => $registrations
                    ->where('status', 'confirmed'),
            ])
            ->latest();

        $eventItems = $eventItemsQuery->get();
        $summary = [
            'totalEvents' => $eventItems->count(),
            'upcomingEvents' => $eventItems->filter(
                fn (Event $event): bool => $event->status === 'published'
                    && $event->starts_at->isFuture(),
            )->count(),
            'draftEvents' => $eventItems->where('status', 'draft')->count(),
            'publishedEvents' => $eventItems->where('status', 'published')->count(),
        ];
        $selectedEventQuery = (clone $events)
            ->with(['type.category'])
            ->withCount([
                'registrations as confirmed_registrations_count' => fn (Builder $registrations): Builder => $registrations
                    ->where('status', 'confirmed'),
                'registrations as checked_in_count' => fn (Builder $registrations): Builder => $registrations
                    ->where('status', 'confirmed')
                    ->whereNotNull('checked_in_at'),
            ])
            ->withSum([
                'ticketOrders as ticket_revenue_cents' => fn (Builder $orders): Builder => $orders
                    ->where('status', 'paid'),
            ], 'total_cents');
        $selectedEventId = $eventId ?? $validated['event'] ?? null;
        $selectedEvent = $selectedEventId === null
            ? null
            : $selectedEventQuery->findOrFail((int) $selectedEventId);
        $selectedEventData = null;

        if ($selectedEvent !== null) {
            $permissions = [
                'can_edit' => $user->canManageEvent($selectedEvent, 'manage_event_features'),
                'can_manage_registrations' => $user->canManageEvent($selectedEvent, 'manage_registrations'),
                'can_manage_attendees' => $user->canManageEvent($selectedEvent, 'manage_attendees'),
                'can_manage_schedule' => $user->canManageEvent($selectedEvent, 'manage_schedule'),
                'can_manage_tickets' => $user->canManageEvent($selectedEvent, 'manage_tickets'),
                'can_check_in' => $user->canManageEvent($selectedEvent, 'manage_checkins'),
            ];
            $canViewRegistrationMetrics = $permissions['can_manage_registrations']
                || $permissions['can_manage_attendees'];
            $publicShareDetails = $this->eventPublicShareDetails($selectedEvent);

            $selectedEventData = [
                'id' => $selectedEvent->id,
                ...$permissions,
                'confirmedRegistrations' => $canViewRegistrationMetrics
                    ? (int) $selectedEvent->getAttribute('confirmed_registrations_count')
                    : null,
                'checkedIn' => $permissions['can_check_in']
                    ? (int) $selectedEvent->getAttribute('checked_in_count')
                    : null,
                'ticketRevenueCents' => $permissions['can_manage_tickets']
                    ? (int) ($selectedEvent->getAttribute('ticket_revenue_cents') ?? 0)
                    : null,
                'slug' => $selectedEvent->slug,
                'title' => $selectedEvent->title,
                'description' => $selectedEvent->description,
                'status' => $selectedEvent->status,
                'starts_at' => $selectedEvent->starts_at->toIso8601String(),
                'ends_at' => $selectedEvent->ends_at?->toIso8601String(),
                'timezone' => $selectedEvent->timezone,
                'venue' => $selectedEvent->venue,
                'capacity' => $selectedEvent->capacity,
                'visibility' => $selectedEvent->visibility,
                'custom_type' => $selectedEvent->custom_type,
                'event_type' => $selectedEvent->type?->name,
                'category_color' => $selectedEvent->type?->category?->color,
                'banner_url' => $selectedEvent->banner_path
                    ? Storage::disk('public')->url($selectedEvent->banner_path)
                    : $selectedEvent->type?->category?->image,
                'public_url' => $publicShareDetails['public_url'],
                'public_qr_code_url' => $publicShareDetails['public_qr_code_url'],
            ];
        }

        return Inertia::render('my-events', [
            'summary' => $summary,
            'events' => $eventItems->map(fn (Event $event): array => [
                'id' => $event->id,
                'title' => $event->title,
                'status' => $event->status,
                'starts_at' => $event->starts_at->toIso8601String(),
                'timezone' => $event->timezone,
                'venue' => $event->venue,
                'capacity' => $event->capacity,
                'confirmedRegistrations' => ($canViewOrganizationRegistrationMetrics
                    || $event->organizer_id === $user->id)
                    ? (int) $event->getAttribute('confirmed_registrations_count')
                    : null,
            ])->all(),
            'selectedEvent' => $selectedEventData,
            'canManageEvents' => $user->hasOrganizationPermission('manage_events'),
        ]);
    }
}
