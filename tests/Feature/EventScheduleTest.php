<?php

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventScheduleDay;
use App\Models\EventSession;
use App\Models\EventType;
use App\Models\Registration;
use App\Models\Speaker;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @return array{event: Event, owner: User}
 */
function makeAgendaEvent(): array
{
    $owner = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Agenda Events',
        'slug' => 'agenda-events',
        'icon' => 'calendar',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Conference',
        'slug' => 'conference',
        'template' => 'general',
    ]);
    $event = Event::create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Agenda Conference',
        'slug' => 'agenda-conference',
        'starts_at' => Carbon::parse('2026-12-01 09:00', 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse('2026-12-02 18:00', 'Asia/Manila')->utc(),
        'capacity' => null,
        'timezone' => 'Asia/Manila',
        'visibility' => 'public',
        'status' => 'published',
        'registration_requires_approval' => false,
        'registration_questions' => [],
    ]);

    return ['event' => $event, 'owner' => $owner];
}

/**
 * @param  array<int, array{name: string, affiliation?: string|null}>  $speakers
 */
function createAgendaSession(
    Event $event,
    string $title,
    string $startsAt,
    string $endsAt,
    ?string $track = null,
    ?int $capacity = null,
    array $speakers = [],
    ?string $sessionCategory = null,
): EventSession {
    $start = Carbon::parse($startsAt, $event->timezone);

    return $event->eventSessions()->create([
        'title' => $title,
        'day_date' => $start->toDateString(),
        'starts_at' => $start->copy()->utc(),
        'ends_at' => Carbon::parse($endsAt, $event->timezone)->utc(),
        'track' => $track,
        'session_category' => $sessionCategory,
        'capacity' => $capacity,
        'speakers' => $speakers,
    ]);
}

function agendaSessionInput(
    string $title,
    string $startsAt,
    string $endsAt,
    ?string $track = null,
    array $speakers = [],
    ?string $sessionCategory = null,
): array {
    return [
        'title' => $title,
        'description' => null,
        'starts_at' => $startsAt,
        'ends_at' => $endsAt,
        'track' => $track,
        'session_category' => $sessionCategory,
        'capacity' => null,
        'speakers' => $speakers,
    ];
}

test('organizers save a multi-day agenda in the event timezone and publish it', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                agendaSessionInput(
                    'Opening keynote',
                    '2026-12-01T10:00',
                    '2026-12-01T11:00',
                    'Main stage',
                    [['name' => 'Avery Speaker', 'affiliation' => 'UV']],
                ),
                agendaSessionInput(
                    'Workshop',
                    '2026-12-02T10:00',
                    '2026-12-02T11:00',
                    'Workshop track',
                ),
            ],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $session = EventSession::query()
        ->where('title', 'Opening keynote')
        ->firstOrFail();

    expect($session->day_date->toDateString())->toBe('2026-12-01')
        ->and($session->starts_at->toIso8601String())->toBe('2026-12-01T02:00:00+00:00')
        ->and($session->speakers)->toBe([
            ['name' => 'Avery Speaker', 'affiliation' => 'UV'],
        ]);

    $this->get(route('events.show', $event->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/show')
            ->where('event.sessions.0.title', 'Opening keynote')
            ->where('event.sessions.1.day_date', '2026-12-02')
            ->where('event.sessions.0.speakers.0.affiliation', 'UV'),
        );
});

test('organizers can create, update, delete, and reorder schedule activities', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $morning = agendaSessionInput(
        'Opening keynote',
        '2026-12-01T10:00',
        '2026-12-01T11:00',
        'Main stage',
        [],
        'Morning session',
    );
    $afternoon = agendaSessionInput(
        'Closing workshop',
        '2026-12-01T13:00',
        '2026-12-01T14:00',
        'Workshop track',
        [],
        'Afternoon session',
    );

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [$morning, $afternoon],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $sessions = $event->eventSessions()->orderBy('sort_order')->get();

    expect($sessions)->toHaveCount(2)
        ->and($sessions[0]->session_category)->toBe('Morning session')
        ->and($sessions[0]->sort_order)->toBe(0)
        ->and($sessions[1]->sort_order)->toBe(1);

    $updatedAfternoon = array_merge($afternoon, [
        'id' => $sessions[1]->id,
        'title' => 'Updated workshop',
        'session_category' => 'Afternoon session',
    ]);
    $retainedMorning = array_merge($morning, ['id' => $sessions[0]->id]);

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [$updatedAfternoon, $retainedMorning],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $reordered = $event->eventSessions()->orderBy('sort_order')->get();

    expect($reordered[0]->id)->toBe($sessions[1]->id)
        ->and($reordered[0]->title)->toBe('Updated workshop')
        ->and($reordered[0]->sort_order)->toBe(0)
        ->and($reordered[1]->id)->toBe($sessions[0]->id);

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [$updatedAfternoon],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $this->assertDatabaseMissing('event_sessions', ['id' => $sessions[0]->id]);
    $this->assertDatabaseHas('event_sessions', [
        'id' => $sessions[1]->id,
        'title' => 'Updated workshop',
        'session_category' => 'Afternoon session',
        'sort_order' => 0,
    ]);
});

test('organizers can name and describe multiple event days', function () {
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'days' => [
                ['date' => '2026-12-01', 'title' => 'Opening Day', 'description' => 'Welcome and keynote.', 'sort_order' => 0],
                ['date' => '2026-12-02', 'title' => 'Competition Day', 'description' => 'Workshops and competition sessions.', 'sort_order' => 1],
            ],
            'sessions' => [],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    expect(EventScheduleDay::query()->where('event_id', $event->id)->get())
        ->toHaveCount(2)
        ->and(EventScheduleDay::query()->where('event_id', $event->id)->orderBy('sort_order')->firstOrFail()->day_date->toDateString())
        ->toBe('2026-12-01')
        ->and(EventScheduleDay::query()->where('event_id', $event->id)->orderBy('sort_order')->firstOrFail()->title)
        ->toBe('Opening Day')
        ->and(EventScheduleDay::query()->where('event_id', $event->id)->orderBy('sort_order')->skip(1)->firstOrFail()->day_date->toDateString())
        ->toBe('2026-12-02')
        ->and(EventScheduleDay::query()->where('event_id', $event->id)->orderBy('sort_order')->skip(1)->firstOrFail()->title)
        ->toBe('Competition Day');
});

test('organizers cannot save a schedule activity with an invalid time range', function () {
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                agendaSessionInput(
                    'Invalid activity',
                    '2026-12-01T11:00',
                    '2026-12-01T10:00',
                ),
            ],
        ])
        ->assertSessionHasErrors([
            'sessions.0.ends_at' => 'The session end must be after its start.',
        ]);

    $this->assertDatabaseCount('event_sessions', 0);
});

test('organizers can schedule overlapping sessions on separate tracks', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                agendaSessionInput('Talk A', '2026-12-01T10:00', '2026-12-01T11:00', 'Stage A'),
                agendaSessionInput('Talk B', '2026-12-01T10:30', '2026-12-01T11:30', 'Stage B'),
            ],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $this->assertDatabaseCount('event_sessions', 2);
});

test('organizers cannot schedule a session outside the event dates', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                agendaSessionInput(
                    'Early session',
                    '2026-11-30T10:00',
                    '2026-11-30T11:00',
                    'Main stage',
                ),
            ],
        ])
        ->assertSessionHasErrors([
            'sessions.0.starts_at' => 'A session cannot start before the event.',
        ]);

    $this->assertDatabaseCount('event_sessions', 0);
});

test('changing the event timezone updates the agenda day without changing session instants', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();
    $session = createAgendaSession(
        $event,
        'Opening keynote',
        '2026-12-01 10:00',
        '2026-12-01 11:00',
        'Main stage',
    );

    $this->actingAs($owner)
        ->put(route('events.update', $event), [
            'title' => $event->title,
            'starts_at' => '2026-11-30T15:00',
            'ends_at' => '2026-12-02T00:00',
            'timezone' => 'Pacific/Honolulu',
            'visibility' => 'public',
        ])
        ->assertRedirect(route('my-events'));

    expect($session->fresh()->day_date->toDateString())->toBe('2026-11-30')
        ->and($session->fresh()->starts_at->toIso8601String())
        ->toBe('2026-12-01T02:00:00+00:00');
});

test('event dates cannot be changed to exclude scheduled sessions', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();
    createAgendaSession(
        $event,
        'Opening keynote',
        '2026-12-01 10:00',
        '2026-12-01 11:00',
        'Main stage',
    );

    $this->actingAs($owner)
        ->put(route('events.update', $event), [
            'title' => $event->title,
            'starts_at' => '2026-12-01T11:00',
            'ends_at' => '2026-12-02T18:00',
            'timezone' => 'Asia/Manila',
            'visibility' => 'public',
        ])
        ->assertSessionHasErrors([
            'starts_at' => 'The event cannot start after one of its scheduled sessions.',
        ]);
});

test('organizers can overlap parallel sessions on the same track', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                agendaSessionInput('Talk A', '2026-12-01T10:00', '2026-12-01T11:00', 'Main stage'),
                agendaSessionInput('Talk B', '2026-12-01T10:30', '2026-12-01T11:30', 'main stage'),
            ],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $this->assertDatabaseCount('event_sessions', 2);
});

test('organizers cannot assign one speaker to overlapping sessions', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                agendaSessionInput(
                    'Talk A',
                    '2026-12-01T10:00',
                    '2026-12-01T11:00',
                    'Stage A',
                    [['name' => 'Avery Speaker', 'affiliation' => 'UV']],
                ),
                agendaSessionInput(
                    'Talk B',
                    '2026-12-01T10:30',
                    '2026-12-01T11:30',
                    'Stage B',
                    [['name' => 'avery speaker', 'affiliation' => 'UV']],
                ),
            ],
        ])
        ->assertSessionHasErrors([
            'sessions.1.speakers' => 'A speaker cannot be assigned to overlapping sessions.',
        ]);

    $this->assertDatabaseCount('event_sessions', 0);
});

test('organizers assign speaker profiles to presentations and duplicated events', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();
    $speaker = Speaker::factory()->for($owner->organization)->create([
        'name' => 'Avery Speaker',
        'affiliation' => 'UV',
        'biography' => 'A researcher and presenter.',
    ]);
    $sessionInput = agendaSessionInput(
        'Opening keynote',
        '2026-12-01T10:00',
        '2026-12-01T11:00',
        'Main stage',
    );
    $sessionInput['speaker_ids'] = [$speaker->id];

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [$sessionInput],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $session = $event->eventSessions()->firstOrFail();
    $this->assertDatabaseHas('event_session_speaker', [
        'event_session_id' => $session->id,
        'speaker_id' => $speaker->id,
    ]);

    $this->get(route('events.show', $event->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('event.sessions.0.speakers.0.name', 'Avery Speaker')
            ->where('event.sessions.0.speakers.0.affiliation', 'UV')
            ->where('event.sessions.0.speakers.0.biography', 'A researcher and presenter.'),
        );

    $this->actingAs($owner)
        ->get(route('organization.speakers.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('speakers.0.name', 'Avery Speaker')
            ->where('speakers.0.sessions.0.title', 'Opening keynote')
            ->where('speakers.0.sessions.0.description', null),
        );

    $this->actingAs($owner)
        ->post(route('events.duplicate', $event))
        ->assertRedirect(route('my-events'));

    $duplicate = Event::query()
        ->where('title', 'Copy of Agenda Conference')
        ->firstOrFail();
    $duplicateSession = $duplicate->eventSessions()->firstOrFail();

    $this->assertDatabaseHas('event_session_speaker', [
        'event_session_id' => $duplicateSession->id,
        'speaker_id' => $speaker->id,
    ]);
});

test('organizers cannot assign one speaker profile to overlapping sessions', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();
    $speaker = Speaker::factory()->for($owner->organization)->create();
    $firstSession = agendaSessionInput(
        'Talk A',
        '2026-12-01T10:00',
        '2026-12-01T11:00',
        'Stage A',
    );
    $secondSession = agendaSessionInput(
        'Talk B',
        '2026-12-01T10:30',
        '2026-12-01T11:30',
        'Stage B',
    );
    $firstSession['speaker_ids'] = [$speaker->id];
    $secondSession['speaker_ids'] = [$speaker->id];

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [$firstSession, $secondSession],
        ])
        ->assertSessionHasErrors([
            'sessions.1.speaker_ids' => 'A speaker cannot be assigned to overlapping sessions.',
        ]);

    $this->assertDatabaseCount('event_sessions', 0);
});

test('organizers cannot assign a speaker profile from another organization', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();
    $otherOwner = User::factory()->organizationOwner()->create();
    $otherSpeaker = Speaker::factory()->for($otherOwner->organization)->create();
    $sessionInput = agendaSessionInput(
        'Opening keynote',
        '2026-12-01T10:00',
        '2026-12-01T11:00',
        'Main stage',
    );
    $sessionInput['speaker_ids'] = [$otherSpeaker->id];

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [$sessionInput],
        ])
        ->assertSessionHasErrors('sessions.0.speaker_ids.0');

    $this->assertDatabaseCount('event_sessions', 0);
});

test('attendees cannot book a full session or overlapping sessions', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event] = makeAgendaEvent();
    $fullSession = createAgendaSession(
        $event,
        'Limited workshop',
        '2026-12-01 10:00',
        '2026-12-01 11:00',
        'Workshop track',
        1,
    );
    $otherTrackSession = createAgendaSession(
        $event,
        'Parallel talk',
        '2026-12-01 10:30',
        '2026-12-01 11:30',
        'Main stage',
    );
    Notification::fake();

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'First Attendee',
        'email' => 'first-agenda@example.com',
        'session_ids' => [$fullSession->id],
    ])->assertRedirect();

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Second Attendee',
        'email' => 'second-agenda@example.com',
        'session_ids' => [$fullSession->id],
    ])->assertSessionHasErrors([
        'session_ids' => 'Limited workshop is full. Choose another session.',
    ]);

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Overlapping Attendee',
        'email' => 'overlap-agenda@example.com',
        'session_ids' => [$fullSession->id, $otherTrackSession->id],
    ])->assertSessionHasErrors([
        'session_ids' => 'Choose sessions that do not overlap.',
    ]);

    $this->assertDatabaseCount('registrations', 1);
    $this->assertDatabaseCount('event_session_registration', 1);
});

test('attendees update session selections privately and cancellation releases the seat', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event] = makeAgendaEvent();
    $firstSession = createAgendaSession(
        $event,
        'Morning session',
        '2026-12-01 10:00',
        '2026-12-01 11:00',
        'Main stage',
        1,
    );
    $secondSession = createAgendaSession(
        $event,
        'Afternoon session',
        '2026-12-01 11:00',
        '2026-12-01 12:00',
        'Main stage',
        1,
    );
    Notification::fake();

    $response = $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Agenda Attendee',
        'email' => 'agenda-attendee@example.com',
        'session_ids' => [$firstSession->id],
    ])->assertRedirect();

    $privatePath = (string) parse_url(
        (string) $response->headers->get('Location'),
        PHP_URL_PATH,
    );
    $token = basename($privatePath);
    $registration = Registration::query()
        ->where('email', 'agenda-attendee@example.com')
        ->firstOrFail();

    $this->post(route('registrations.sessions.update', [
        'event' => $event->id,
        'registration' => $registration->id,
        'token' => $token,
    ]), [
        'session_ids' => [$secondSession->id],
    ])->assertRedirect();

    $this->assertDatabaseMissing('event_session_registration', [
        'event_session_id' => $firstSession->id,
        'registration_id' => $registration->id,
    ]);
    $this->assertDatabaseHas('event_session_registration', [
        'event_session_id' => $secondSession->id,
        'registration_id' => $registration->id,
    ]);

    $this->post(route('registrations.cancel', [
        'event' => $event->id,
        'registration' => $registration->id,
        'token' => $token,
    ]))->assertRedirect();

    $this->assertDatabaseMissing('event_session_registration', [
        'event_session_id' => $secondSession->id,
        'registration_id' => $registration->id,
    ]);

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Next Attendee',
        'email' => 'next-agenda@example.com',
        'session_ids' => [$secondSession->id],
    ])->assertRedirect();

    $this->assertDatabaseHas('event_session_registration', [
        'event_session_id' => $secondSession->id,
    ]);
});

test('organizers cannot make existing attendee bookings overlap', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeAgendaEvent();
    $firstSession = createAgendaSession(
        $event,
        'First session',
        '2026-12-01 10:00',
        '2026-12-01 11:00',
        'Stage A',
    );
    $secondSession = createAgendaSession(
        $event,
        'Second session',
        '2026-12-01 11:00',
        '2026-12-01 12:00',
        'Stage B',
    );
    Notification::fake();

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Agenda Attendee',
        'email' => 'agenda-conflict@example.com',
        'session_ids' => [$firstSession->id, $secondSession->id],
    ])->assertRedirect();

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [
                array_merge(
                    agendaSessionInput('First session', '2026-12-01T10:00', '2026-12-01T11:00', 'Stage A'),
                    ['id' => $firstSession->id],
                ),
                array_merge(
                    agendaSessionInput('Second session', '2026-12-01T10:30', '2026-12-01T11:30', 'Stage B'),
                    ['id' => $secondSession->id],
                ),
            ],
        ])
        ->assertSessionHasErrors([
            'sessions.1.starts_at' => 'This change conflicts with an attendee’s existing session bookings.',
        ]);

    expect($secondSession->fresh()->starts_at->toIso8601String())
        ->toBe('2026-12-01T03:00:00+00:00');
});

test('organizers cannot manage another organization’s event schedule', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event] = makeAgendaEvent();
    $otherOwner = User::factory()->organizationOwner()->create();

    $this->actingAs($otherOwner)
        ->put(route('events.schedule.update', $event), ['sessions' => []])
        ->assertNotFound();

    $this->assertDatabaseCount('event_sessions', 0);
});
