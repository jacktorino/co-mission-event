<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Models\Event;
use App\Models\EventSession;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\Speaker;
use App\Models\User;
use App\Models\Venue;
use App\Services\AttendeeNotificationService;
use App\Services\EventAvailabilityService;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class EventController extends Controller
{
    public function store(
        StoreEventRequest $request,
        EventAvailabilityService $availability,
    ): RedirectResponse {
        $data = $request->validated();
        $venueIds = array_map('intval', $data['venue_ids'] ?? []);
        unset($data['venue_ids']);
        $isCustom = empty($data['event_type_id']);

        if ($isCustom) {
            $eventType = EventType::query()
                ->where('category_id', $data['category_id'])
                ->where('template', 'general')
                ->first();

            abort_unless(
                $eventType !== null,
                422,
                'This category has no general event type. Run the seeder.'
            );

            $data['event_type_id'] = $eventType->id;
            $data['custom_type'] = trim($data['custom_type']);
        } else {
            $data['custom_type'] = null;
        }

        unset($data['category_id']);

        $timezone = $data['timezone'] ?? 'UTC';
        $data['timezone'] = $timezone;
        $data['starts_at'] = Carbon::parse($data['starts_at'], $timezone)->utc();
        $data['ends_at'] = filled($data['ends_at'] ?? null)
            ? Carbon::parse($data['ends_at'], $timezone)->utc()
            : null;
        $data['organizer_id'] = $request->user()->id;
        $data['organization_id'] = $request->user()->organization_id;

        if ($data['organization_id'] !== null) {
            $bookings = $availability->bookingsForOrganization(
                $data['organization_id'],
            );
            $bookingEnd = $data['ends_at'] ?? $data['starts_at']->copy()->addHour();

            if ($availability->overlapsBooking(
                $bookings,
                $venueIds,
                $venueIds === [] ? ($data['venue'] ?? null) : null,
                $data['starts_at'],
                $bookingEnd,
            )) {
                throw ValidationException::withMessages([
                    'starts_at' => 'The event time overlaps an existing booking at this venue.',
                ]);
            }

            $this->assertTemplateTimesAvailable(
                $data,
                $timezone,
                $bookings,
                $availability,
            );
        }

        $data['slug'] = $this->uniqueSlug($data['title']);
        $data['status'] = 'draft';
        $data['visibility'] = $data['visibility'] ?? 'public';
        $data['registration_requires_approval'] = $data['registration_requires_approval'] ?? false;
        $data['registration_questions'] = $data['registration_questions'] ?? [];
        $data['banner_path'] = $this->storeOptionalImage(
            $request->file('banner'),
            'events/banners',
        );
        unset($data['banner']);

        $event = Event::create($data);

        if ($venueIds !== []) {
            $event->venues()->sync(
                collect($venueIds)
                    ->values()
                    ->mapWithKeys(fn (int $venueId, int $index): array => [
                        $venueId => ['sort_order' => $index],
                    ])
                    ->all(),
            );
        }

        return back()->with([
            'success' => 'Event created successfully.',
            'createdEventId' => $event->id,
        ]);
    }

    public function manage(
        Request $request,
        int $eventId,
        EventAvailabilityService $availability,
    ): Response {
        $event = Event::query()->findOrFail($eventId);

        if (! $request->user()->canManageEvent($event, 'manage_event_features')) {
            return app(DashboardController::class)->myEvents($request, $eventId);
        }

        return $this->renderEditPage($request, $event, $availability);
    }

    public function edit(
        Request $request,
        Event $event,
        EventAvailabilityService $availability,
    ): Response {
        return $this->renderEditPage($request, $event, $availability);
    }

    private function renderEditPage(
        Request $request,
        Event $event,
        EventAvailabilityService $availability,
    ): Response {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        $event->load(['type.category', 'venues']);
        $publicShareDetails = $this->eventPublicShareDetails($event);
        $canManageRegistrations = $request->user()->canManageEvent($event, 'manage_registrations');
        $canManageTickets = $request->user()->canManageEvent($event, 'manage_tickets');
        $eventStaff = $event->users()
            ->select('users.id', 'users.name', 'users.email', 'event_user.role as assigned_role', 'event_user.permissions')
            ->get()
            ->map(function (User $user): array {
                $permissions = $user->pivot->permissions;
                $permissions = is_string($permissions)
                    ? json_decode($permissions, true)
                    : $permissions;

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => (string) $user->getAttribute('assigned_role'),
                    'permissions' => is_array($permissions)
                        ? array_values(array_intersect($permissions, Organization::EVENT_PERMISSIONS))
                        : null,
                ];
            })
            ->all();

        return Inertia::render('events/edit', [
            'event' => [
                'id' => $event->id,
                'can_edit' => $request->user()->canManageEvent($event, 'manage_event_features'),
                'can_manage_registrations' => $canManageRegistrations,
                'can_manage_attendees' => $request->user()->canManageEvent($event, 'manage_attendees'),
                'can_manage_schedule' => $request->user()->canManageEvent($event, 'manage_schedule'),
                'can_manage_tickets' => $canManageTickets,
                'can_check_in' => $request->user()->canManageEvent($event, 'manage_checkins'),
                'pending_payments' => $canManageTickets
                    ? $event->ticketOrders()->where('status', 'pending_payment')->count()
                    : 0,
                'pending_registrations' => $canManageRegistrations
                    ? $event->registrations()->where('status', 'pending')->count()
                    : 0,
                'slug' => $event->slug,
                'title' => $event->title,
                'description' => $event->description,
                'venue' => $event->venue,
                'location_latitude' => $event->location_latitude,
                'location_longitude' => $event->location_longitude,
                'location_place_id' => $event->location_place_id,
                'venue_ids' => $event->venues->pluck('id')->all(),
                'starts_at' => $event->starts_at
                    ->copy()
                    ->setTimezone($event->timezone)
                    ->format('Y-m-d\TH:i'),
                'ends_at' => $event->ends_at?->copy()
                    ->setTimezone($event->timezone)
                    ->format('Y-m-d\TH:i'),
                'capacity' => $event->capacity,
                'timezone' => $event->timezone,
                'visibility' => $event->visibility,
                'registration_requires_approval' => $event->registration_requires_approval,
                'registration_questions' => $event->registration_questions ?? [],
                'status' => $event->status,
                'public_url' => $publicShareDetails['public_url'],
                'public_qr_code_url' => $publicShareDetails['public_qr_code_url'],
                'event_type' => $event->custom_type ?? $event->type?->name,
                'banner_url' => $event->banner_path
                    ? Storage::disk('public')->url($event->banner_path)
                    : $event->type?->category?->image,
            ],
            'availabilityBookings' => $availability->bookingsForOrganization(
                (int) $event->organization_id,
                $event->id,
            ),
            'venues' => Venue::query()
                ->where('organization_id', $event->organization_id)
                ->orderBy('name')
                ->get()
                ->map(fn (Venue $venue): array => [
                    'id' => $venue->id,
                    'name' => $venue->name,
                    'type' => $venue->type,
                    'capacity' => $venue->capacity,
                ])
                ->all(),
            'eventStaff' => $eventStaff,
            'canManageStaff' => $request->user()->hasOrganizationPermission('manage_permissions'),
        ]);
    }

    public function update(
        UpdateEventRequest $request,
        Event $event,
        EventAvailabilityService $availability,
        AttendeeNotificationService $notifications,
    ): RedirectResponse {
        $this->ensureEventBelongsToOrganization($request->user(), $event);

        $data = $request->validated();
        $venueInput = $data['venue_ids'] ?? null;
        $venueSync = null;

        if ($venueInput !== null) {
            if (! is_array($venueInput)) {
                throw ValidationException::withMessages([
                    'venue_ids' => 'Choose valid venues for this event.',
                ]);
            }

            $venueSync = [];

            foreach ($venueInput as $index => $venueId) {
                if (! is_int($venueId) && ! is_string($venueId)) {
                    throw ValidationException::withMessages([
                        'venue_ids' => 'Choose valid venues for this event.',
                    ]);
                }

                $venueSync[(int) $venueId] = ['sort_order' => (int) $index];
            }
        }

        unset($data['venue_ids']);
        $clearRegistrationQuestions = (bool) ($data['clear_registration_questions'] ?? false);
        unset($data['clear_registration_questions']);
        if ($clearRegistrationQuestions) {
            $data['registration_questions'] = [];
        }

        $removeBanner = (bool) ($data['remove_banner'] ?? false);
        unset($data['remove_banner'], $data['banner']);

        $timezone = $data['timezone'];
        $data['starts_at'] = Carbon::parse($data['starts_at'], $timezone)->utc();
        $data['ends_at'] = filled($data['ends_at'] ?? null)
            ? Carbon::parse($data['ends_at'], $timezone)->utc()
            : null;

        $venueIds = $venueSync === null
            ? $event->venues()->pluck('venues.id')->all()
            : array_keys($venueSync);
        $venueName = $venueIds === []
            ? ($data['venue'] ?? $event->venue)
            : null;
        $bookingEnd = $data['ends_at'] ?? $data['starts_at']->copy()->addHour();

        if ($availability->overlapsBooking(
            $availability->bookingsForOrganization(
                (int) $event->organization_id,
                $event->id,
            ),
            $venueIds,
            $venueName,
            $data['starts_at'],
            $bookingEnd,
        )) {
            throw ValidationException::withMessages([
                'starts_at' => 'The event time overlaps an existing booking at this venue.',
            ]);
        }

        $oldTitle = $event->title;
        $oldStartsAt = $event->starts_at->copy();
        $oldEndsAt = $event->ends_at?->copy();
        $oldBannerPath = $event->banner_path;
        $oldTimezone = $event->timezone;
        $eventScheduleChanged = $oldTitle !== $data['title']
            || ! $oldStartsAt->equalTo($data['starts_at'])
            || (($oldEndsAt === null) !== ($data['ends_at'] === null))
            || ($oldEndsAt !== null && $data['ends_at'] !== null && ! $oldEndsAt->equalTo($data['ends_at']))
            || $oldTimezone !== $timezone;
        $reminderScheduleChanged = ! $oldStartsAt->equalTo($data['starts_at'])
            || $oldTimezone !== $timezone;
        $newBanner = $request->file('banner');

        if ($newBanner instanceof UploadedFile) {
            $data['banner_path'] = $this->storeOptionalImage($newBanner, 'events/banners');
        } elseif ($removeBanner) {
            $data['banner_path'] = null;
        }

        DB::transaction(function () use (
            $event,
            $data,
            $oldTimezone,
            $timezone,
            $venueSync,
            $reminderScheduleChanged,
        ): void {
            $event->update($data);

            if ($reminderScheduleChanged) {
                $event->forceFill(['reminder_sent_at' => null])->save();
            }

            if ($venueSync !== null) {
                if (
                    $event->eventSessions()
                        ->whereNotNull('venue_id')
                        ->whereNotIn('venue_id', array_keys($venueSync))
                        ->exists()
                ) {
                    throw ValidationException::withMessages([
                        'venue_ids' => 'A venue assigned to a session cannot be removed from this event.',
                    ]);
                }

                $event->venues()->sync($venueSync);
            }

            if ($oldTimezone !== $timezone) {
                $event->eventSessions()->get()->each(function (EventSession $session) use ($timezone): void {
                    $session->update([
                        'day_date' => $session->starts_at
                            ->copy()
                            ->setTimezone($timezone)
                            ->toDateString(),
                    ]);
                });
            }
        });

        if ($oldBannerPath !== null && $event->banner_path !== $oldBannerPath) {
            Storage::disk('public')->delete($oldBannerPath);
        }

        $event->refresh();

        if ($eventScheduleChanged) {
            $scheduleChanges = [];

            if ($oldTitle !== $event->title) {
                $scheduleChanges[] = "Event title changed from \"{$oldTitle}\" to \"{$event->title}\".";
            }

            if (! $oldStartsAt->equalTo($event->starts_at)) {
                $scheduleChanges[] = 'Start time changed from '.$oldStartsAt
                    ->copy()
                    ->setTimezone($oldTimezone)
                    ->format('F j, Y g:i A T').' to '.$event->starts_at
                    ->copy()
                    ->setTimezone($event->timezone)
                    ->format('F j, Y g:i A T').'.';
            }

            if (
                ($oldEndsAt === null) !== ($event->ends_at === null)
                || ($oldEndsAt !== null && $event->ends_at !== null && ! $oldEndsAt->equalTo($event->ends_at))
            ) {
                $oldEnd = $oldEndsAt?->copy()
                    ->setTimezone($oldTimezone)
                    ->format('F j, Y g:i A T') ?? 'not set';
                $newEnd = $event->ends_at?->copy()
                    ->setTimezone($event->timezone)
                    ->format('F j, Y g:i A T') ?? 'not set';
                $scheduleChanges[] = "End time changed from {$oldEnd} to {$newEnd}.";
            }

            if ($oldTimezone !== $event->timezone) {
                $scheduleChanges[] = "Time zone changed from {$oldTimezone} to {$event->timezone}.";
            }

            $actor = $request->user();
            abort_unless($actor instanceof User, 403);

            $notifications->sendToEvent(
                $event,
                'schedule_change',
                ['schedule_changes' => implode("\n", $scheduleChanges)],
                $actor->id,
            );
        }

        return redirect()->route('my-events')->with('success', 'Event updated successfully.');
    }

    public function duplicate(Request $request, Event $event): RedirectResponse
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);

        $duplicate = $event->replicate(['gallery_paths']);
        $duplicate->title = 'Copy of '.Str::limit($event->title, 240, '');
        $duplicate->slug = $this->uniqueSlug($duplicate->title);
        $duplicate->status = 'draft';
        $duplicate->banner_path = $this->copyMedia($event->banner_path);
        $duplicate->save();
        $duplicate->venues()->sync(
            $event->venues()
                ->orderByPivot('sort_order')
                ->get()
                ->mapWithKeys(fn (Venue $venue, int $index): array => [
                    $venue->id => ['sort_order' => $index],
                ])
                ->all(),
        );
        $event->eventSessions()
            ->with('presenters')
            ->orderBy('day_date')
            ->orderBy('starts_at')
            ->orderBy('sort_order')
            ->get()
            ->each(function (EventSession $session) use ($duplicate): void {
                $duplicateSession = $duplicate->eventSessions()->create($session->only([
                    'title',
                    'description',
                    'day_date',
                    'track',
                    'session_category',
                    'starts_at',
                    'ends_at',
                    'capacity',
                    'venue_id',
                    'speakers',
                    'sort_order',
                ]));
                $duplicateSession->presenters()->sync(
                    $session->presenters
                        ->mapWithKeys(fn (Speaker $speaker, int $index): array => [
                            $speaker->id => ['sort_order' => $index],
                        ])
                        ->all(),
                );
            });
        $event->ticketTypes->each(function ($ticketType) use ($duplicate): void {
            $duplicate->ticketTypes()->create($ticketType->only([
                'name',
                'category',
                'description',
                'price_cents',
                'quantity_limit',
                'sales_starts_at',
                'sales_ends_at',
                'is_active',
            ]));
        });
        $event->ticketPromotions->each(function ($promotion) use ($duplicate): void {
            $duplicate->ticketPromotions()->create($promotion->only([
                'code',
                'discount_type',
                'discount_value',
                'usage_limit',
                'starts_at',
                'ends_at',
                'is_active',
            ]));
        });

        return redirect()->route('my-events')->with('success', 'Event duplicated as a draft.');
    }

    public function publish(Request $request, Event $event): RedirectResponse
    {
        return $this->setStatus($request, $event, 'published');
    }

    public function draft(Request $request, Event $event): RedirectResponse
    {
        return $this->setStatus($request, $event, 'draft');
    }

    public function archive(Request $request, Event $event): RedirectResponse
    {
        return $this->setStatus($request, $event, 'archived');
    }

    public function destroy(Request $request, Event $event): RedirectResponse
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        $event->delete();

        return redirect()->route('my-events')->with('success', 'Event deleted.');
    }

    public function qrCode(Event $event): SymfonyResponse
    {
        abort_unless(
            $event->status === 'published' && $event->visibility === 'public',
            404,
        );

        $publicUrl = route('events.show', ['event' => $event->slug]);
        $renderer = new ImageRenderer(new RendererStyle(360, 4), new SvgImageBackEnd);
        $qrSvg = (new Writer($renderer))->writeString($publicUrl);
        $svgStart = strpos($qrSvg, '<svg');

        if ($svgStart === false) {
            throw new RuntimeException('The QR code generator did not return valid SVG markup.');
        }

        $qrSvg = substr($qrSvg, $svgStart);

        return response($qrSvg, headers: [
            'Content-Type' => 'image/svg+xml; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function show(Request $request, Event $event): Response
    {
        abort_unless(
            $event->status === 'published' && $event->visibility === 'public',
            404,
        );

        $event->load(['organization', 'organizer', 'type.category', 'venues', 'programDesign.publishedVersion']);
        $ticketTypes = $event->ticketTypes()
            ->where('is_active', true)
            ->withCount([
                'orders as reserved_count' => fn ($query) => $query
                    ->whereIn('status', ['pending_payment', 'paid']),
            ])
            ->orderBy('price_cents')
            ->orderBy('id')
            ->get();
        $registrationCount = $event->registrations()
            ->whereIn('status', ['confirmed', 'pending'])
            ->count();
        $sessions = $event->eventSessions()
            ->with(['presenters', 'venue'])
            ->withCount('registrations')
            ->orderBy('day_date')
            ->orderBy('starts_at')
            ->orderBy('sort_order')
            ->get();

        $submittedRegistration = null;
        $registrationId = $request->integer('registration');
        $registrationToken = $request->string('token')->toString();

        if ($registrationId > 0 && $registrationToken !== '') {
            $registration = Registration::query()
                ->where('event_id', $event->id)
                ->with('ticketOrders.payment')
                ->find($registrationId);

            if (
                $registration !== null
                && $registration->management_token_hash !== null
                && hash_equals(
                    $registration->management_token_hash,
                    hash('sha256', $registrationToken),
                )
            ) {
                $ticketOrder = $registration->ticketOrders->sortByDesc('id')->first();
                $qrRenderer = new ImageRenderer(
                    new RendererStyle(320, 4),
                    new SvgImageBackEnd,
                );
                $qrSvg = (new Writer($qrRenderer))->writeString($registration->qr_token);

                $submittedRegistration = [
                    'id' => $registration->id,
                    'name' => $registration->name,
                    'email' => $registration->email,
                    'status' => $registration->status,
                    'registered_at' => $registration->registered_at?->toIso8601String(),
                    'qr_code_url' => 'data:image/svg+xml;base64,'.base64_encode($qrSvg),
                    'ticket_order' => $ticketOrder === null ? null : [
                        'ticket_name' => $ticketOrder->ticket_name,
                        'order_number' => $ticketOrder->order_number,
                        'total_cents' => $ticketOrder->total_cents,
                        'currency' => $ticketOrder->currency,
                        'status' => $ticketOrder->status,
                        'payment_method' => $ticketOrder->payment?->method,
                        'payment_status' => $ticketOrder->payment?->status,
                    ],
                ];
            }
        }

        return Inertia::render('events/show', [
            'event' => [
                'slug' => $event->slug,
                'title' => $event->title,
                'organization_name' => $event->organization?->name,
                'organizer_email' => $event->organizer?->email,
                'description' => $event->description,
                'venue' => $event->venue,
                'location_latitude' => $event->location_latitude,
                'location_longitude' => $event->location_longitude,
                'location_place_id' => $event->location_place_id,
                'venues' => $event->venues
                    ->map(fn (Venue $venue): array => $venue->publicData())
                    ->all(),
                'starts_at' => $event->starts_at->toIso8601String(),
                'ends_at' => $event->ends_at?->toIso8601String(),
                'timezone' => $event->timezone,
                'capacity' => $event->capacity,
                'registration_count' => $registrationCount,
                'event_full' => $event->capacity !== null && $registrationCount >= $event->capacity,
                'registration_open' => $event->starts_at->isFuture(),
                'registration_requires_approval' => $event->registration_requires_approval,
                'registration_questions' => $event->registration_questions ?? [],
                'sessions' => $sessions
                    ->map(fn (EventSession $session): array => [
                        'id' => $session->id,
                        'title' => $session->title,
                        'description' => $session->description,
                        'day_date' => $session->day_date->toDateString(),
                        'track' => $session->track,
                        'session_category' => $session->session_category,
                        'starts_at' => $session->starts_at->toIso8601String(),
                        'ends_at' => $session->ends_at->toIso8601String(),
                        'capacity' => $session->capacity,
                        'registered_count' => $session->registrations_count,
                        'is_available' => $session->capacity === null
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
                        'venue' => $session->venue?->publicData(),
                    ])
                    ->all(),
                'ticket_types' => $ticketTypes
                    ->map(fn ($ticketType): array => [
                        'id' => $ticketType->id,
                        'name' => $ticketType->name,
                        'category' => $ticketType->category,
                        'description' => $ticketType->description,
                        'price_cents' => $ticketType->price_cents,
                        'quantity_limit' => $ticketType->quantity_limit,
                        'available_quantity' => $ticketType->quantity_limit === null
                            ? null
                            : max(0, $ticketType->quantity_limit - $ticketType->reserved_count),
                        'sales_starts_at' => $ticketType->sales_starts_at?->toIso8601String(),
                        'sales_ends_at' => $ticketType->sales_ends_at?->toIso8601String(),
                        'is_available' => (
                            ($ticketType->quantity_limit === null || $ticketType->quantity_limit > $ticketType->reserved_count)
                            && ($ticketType->sales_starts_at === null || $ticketType->sales_starts_at->isPast())
                            && ($ticketType->sales_ends_at === null || $ticketType->sales_ends_at->isFuture())
                        ),
                    ])
                    ->all(),
                'payment_instructions' => [
                    'gcash' => $event->gcash_payment_instructions ?? $event->payment_instructions,
                    'maya' => $event->maya_payment_instructions ?? $event->payment_instructions,
                ],
                'payment_qr_urls' => [
                    'gcash' => $event->gcash_qr_path === null
                        ? null
                        : '/storage/'.ltrim($event->gcash_qr_path, '/'),
                    'maya' => $event->maya_qr_path === null
                        ? null
                        : '/storage/'.ltrim($event->maya_qr_path, '/'),
                ],
                'event_type' => $event->custom_type ?? $event->type?->name,
                'category' => $event->type?->category?->name,
                'banner_url' => $event->banner_path
                    ? Storage::disk('public')->url($event->banner_path)
                    : $event->type?->category?->image,
            ],
            'submittedRegistration' => $submittedRegistration,
            'publishedProgram' => $event->programDesign?->publishedVersion === null ? null : [
                'version' => $event->programDesign->publishedVersion->version_number,
                'published_at' => $event->programDesign->publishedVersion->published_at->toIso8601String(),
                'document' => $event->programDesign->publishedVersion->document,
            ],
        ]);
    }

    private function setStatus(Request $request, Event $event, string $status): RedirectResponse
    {
        $this->ensureEventBelongsToOrganization($request->user(), $event);
        $event->update(['status' => $status]);

        return redirect()->route('my-events')->with('success', "Event {$status}.");
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<int, array{
     *     venue_id: int|null,
     *     venue_name: string|null,
     *     starts_at: string,
     *     ends_at: string
     * }>  $bookings
     */
    private function assertTemplateTimesAvailable(
        array $data,
        string $timezone,
        array $bookings,
        EventAvailabilityService $availability,
    ): void {
        $eventType = EventType::query()->find($data['event_type_id'] ?? null);
        $sections = $eventType === null
            ? []
            : config("event_templates.{$eventType->template}.sections", []);
        $templateData = $data['template_data'] ?? [];
        $errors = [];

        foreach ($sections as $sectionKey => $section) {
            $fields = $section['fields'] ?? [];

            foreach ($fields as $fieldKey => $field) {
                if (($field['type'] ?? null) !== 'datetime-local') {
                    continue;
                }

                $fieldValues = [];

                if (($section['type'] ?? null) === 'repeater') {
                    foreach ($templateData[$sectionKey] ?? [] as $rowIndex => $row) {
                        if (! is_array($row)) {
                            continue;
                        }

                        $fieldValues[] = [
                            "template_data.{$sectionKey}.{$rowIndex}.{$fieldKey}" => $row[$fieldKey] ?? null,
                        ];
                    }
                } else {
                    $sectionValues = $templateData[$sectionKey] ?? [];
                    $fieldValues[] = [
                        "template_data.{$sectionKey}.{$fieldKey}" => is_array($sectionValues)
                                ? ($sectionValues[$fieldKey] ?? null)
                                : null,
                    ];
                }

                foreach ($fieldValues as $valueData) {
                    foreach ($valueData as $fieldPath => $value) {
                        if (is_string($value) && $value !== '' && $availability->instantIsBooked(
                            $bookings,
                            [],
                            $data['venue'] ?? null,
                            Carbon::parse($value, $timezone)->utc(),
                        )) {
                            $errors[$fieldPath] = 'The selected time overlaps an existing booking at this venue.';
                        }
                    }
                }
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    private function ensureEventBelongsToOrganization(User $user, Event $event): void
    {
        abort_unless(
            $user->isPlatformAdmin() || $event->organization_id === $user->organization_id,
            404,
        );
    }

    private function uniqueSlug(string $title): string
    {
        do {
            $slug = Str::slug($title).'-'.Str::lower(Str::random(6));
        } while (Event::withTrashed()->where('slug', $slug)->exists());

        return $slug;
    }

    private function storeOptionalImage(?UploadedFile $image, string $directory): ?string
    {
        return $image === null ? null : $this->storeImage($image, $directory);
    }

    private function storeImage(UploadedFile $image, string $directory): string
    {
        $path = $image->storePublicly($directory, 'public');

        if (! is_string($path)) {
            throw new RuntimeException('Unable to store event media.');
        }

        return $path;
    }

    private function copyMedia(?string $path): ?string
    {
        if ($path === null) {
            return null;
        }

        $extension = pathinfo($path, PATHINFO_EXTENSION);
        $copyPath = 'events/duplicates/'.Str::uuid().($extension !== '' ? '.'.$extension : '');

        if (! Storage::disk('public')->copy($path, $copyPath)) {
            throw new RuntimeException('Unable to copy event media.');
        }

        return $copyPath;
    }
}
