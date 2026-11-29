<?php

use App\Models\Event;
use App\Models\EventSession;
use App\Models\Registration;
use App\Models\User;
use App\Models\Venue;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;

function fakeVenueMap(string $name): UploadedFile
{
    $contents = base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lVQAAAAASUVORK5CYII=',
        true,
    );

    if (! is_string($contents)) {
        throw new RuntimeException('The test map fixture could not be decoded.');
    }

    return UploadedFile::fake()->createWithContent($name, $contents);
}

/**
 * @return array{event: Event, owner: User}
 */
function makeVenueManagementEvent(): array
{
    $owner = User::factory()->organizationOwner()->create();
    $event = Event::factory()
        ->for($owner, 'organizer')
        ->for($owner->organization)
        ->create([
            'title' => 'Venue Management Conference',
            'slug' => 'venue-management-conference-'.$owner->id,
            'starts_at' => Carbon::parse('2026-12-01 09:00', 'Asia/Manila')->utc(),
            'ends_at' => Carbon::parse('2026-12-01 18:00', 'Asia/Manila')->utc(),
            'timezone' => 'Asia/Manila',
            'status' => 'published',
            'visibility' => 'public',
        ]);

    return ['event' => $event, 'owner' => $owner];
}

/**
 * @return array<string, mixed>
 */
function venueEventUpdateData(Event $event): array
{
    return [
        'title' => $event->title,
        'description' => $event->description,
        'venue' => $event->venue,
        'starts_at' => $event->starts_at->copy()->setTimezone($event->timezone)->format('Y-m-d\TH:i'),
        'ends_at' => $event->ends_at?->copy()->setTimezone($event->timezone)->format('Y-m-d\TH:i'),
        'capacity' => $event->capacity,
        'timezone' => $event->timezone,
        'visibility' => $event->visibility,
        'registration_requires_approval' => $event->registration_requires_approval,
        'registration_questions' => [],
    ];
}

test('organization owners manage venue profiles and map images', function () {
    ['owner' => $owner] = makeVenueManagementEvent();
    Storage::fake('public');

    $this->actingAs($owner)
        ->post(route('organization.venues.store'), [
            'name' => 'Riverside Hall',
            'type' => 'physical',
            'address' => '10 Riverside Road',
            'capacity' => 180,
            'seating_arrangement' => 'Theater',
            'facilities' => ['Wi-Fi', 'Projector'],
            'map_url' => 'https://maps.example.test/riverside',
            'map_image' => fakeVenueMap('riverside-map.png'),
        ])
        ->assertRedirect();

    $venue = Venue::query()->where('name', 'Riverside Hall')->firstOrFail();
    $oldMapPath = $venue->map_image_path;

    expect($venue->organization_id)->toBe($owner->organization_id)
        ->and($venue->facilities)->toBe(['Wi-Fi', 'Projector'])
        ->and($oldMapPath)->not->toBeNull();
    Storage::disk('public')->assertExists($oldMapPath);

    $this->actingAs($owner)
        ->put(route('organization.venues.update', $venue), [
            'name' => 'Riverside Conference Hall',
            'type' => 'hybrid',
            'address' => '12 Riverside Road',
            'meeting_url' => 'https://meet.example.test/riverside',
            'capacity' => 200,
            'seating_arrangement' => 'Classroom',
            'facilities' => ['Wi-Fi', 'Accessible entrance'],
            'map_url' => 'https://maps.example.test/riverside-updated',
            'map_image' => fakeVenueMap('riverside-updated.png'),
        ])
        ->assertRedirect();

    $venue->refresh();
    $currentMapPath = $venue->map_image_path;

    expect($venue->name)->toBe('Riverside Conference Hall')
        ->and($venue->type)->toBe('hybrid')
        ->and($venue->meeting_url)->toBe('https://meet.example.test/riverside')
        ->and($venue->capacity)->toBe(200)
        ->and($venue->facilities)->toBe(['Wi-Fi', 'Accessible entrance'])
        ->and($currentMapPath)->not->toBe($oldMapPath);
    Storage::disk('public')->assertMissing($oldMapPath);
    Storage::disk('public')->assertExists($currentMapPath);

    $this->actingAs($owner)
        ->get(route('organization.venues.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('organization/venues')
            ->where('venues.0.name', 'Riverside Conference Hall')
            ->where('venues.0.capacity', 200),
        );

    $this->actingAs($owner)
        ->delete(route('organization.venues.destroy', $venue))
        ->assertRedirect();

    $this->assertModelMissing($venue);
    Storage::disk('public')->assertMissing($currentMapPath);
});

test('venues cannot be managed across organizations or without event permission', function () {
    ['event' => $event, 'owner' => $owner] = makeVenueManagementEvent();
    $otherOwner = User::factory()->organizationOwner()->create();
    $venue = Venue::factory()->for($owner->organization)->create();
    $foreignVenue = Venue::factory()->for($otherOwner->organization)->create();
    $member = User::factory()
        ->for($owner->organization)
        ->create([
            'organization_role' => 'staff',
            'organization_permissions' => ['view_events'],
        ]);

    $this->actingAs($otherOwner)
        ->put(route('organization.venues.update', $venue), [
            'name' => 'Cross-organization edit',
            'type' => 'physical',
            'address' => 'Other address',
        ])
        ->assertNotFound();

    $this->actingAs($member)
        ->post(route('organization.venues.store'), [
            'name' => 'Unauthorized venue',
            'type' => 'physical',
            'address' => 'Unauthorized address',
        ])
        ->assertForbidden();

    $this->actingAs($owner)
        ->put(route('events.update', $event), [
            ...venueEventUpdateData($event),
            'venue_ids' => [$foreignVenue->id],
        ])
        ->assertSessionHasErrors('venue_ids.0');

    $this->assertDatabaseMissing('venues', ['name' => 'Unauthorized venue']);
    expect($venue->fresh()->name)->not->toBe('Cross-organization edit');
});

test('venues cannot be deleted while assigned to events or sessions', function () {
    ['event' => $event, 'owner' => $owner] = makeVenueManagementEvent();
    $venue = Venue::factory()->for($owner->organization)->create();
    $event->venues()->attach($venue->id);

    $this->actingAs($owner)
        ->delete(route('organization.venues.destroy', $venue))
        ->assertSessionHasErrors([
            'venue' => 'Remove this venue from all events and sessions before deleting it.',
        ]);

    $this->assertModelExists($venue);
    $this->assertDatabaseHas('event_venue', [
        'event_id' => $event->id,
        'venue_id' => $venue->id,
    ]);
});

test('organizers assign event venues and reject session capacity above the venue limit', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeVenueManagementEvent();
    $venue = Venue::factory()->for($owner->organization)->create([
        'name' => 'Small Workshop Room',
        'capacity' => 20,
    ]);

    $this->actingAs($owner)
        ->put(route('events.update', $event), [
            ...venueEventUpdateData($event),
            'venue_ids' => [$venue->id],
        ])
        ->assertRedirect(route('my-events'));

    $event->refresh();
    expect($event->venues->modelKeys())->toBe([$venue->id]);

    $this->actingAs($owner)
        ->get(route('events.edit', $event))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/edit')
            ->where('event.venue_ids.0', $venue->id)
            ->where('venues.0.name', 'Small Workshop Room'),
        );

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [[
                'title' => 'Hands-on workshop',
                'description' => null,
                'starts_at' => '2026-12-01T10:00',
                'ends_at' => '2026-12-01T11:00',
                'track' => 'Workshop room',
                'capacity' => 21,
                'venue_id' => $venue->id,
                'speaker_ids' => [],
            ]],
        ])
        ->assertSessionHasErrors([
            'sessions.0.capacity' => 'Session capacity cannot exceed the assigned venue capacity.',
        ]);

    $this->assertDatabaseCount('event_sessions', 0);

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), [
            'sessions' => [[
                'title' => 'Hands-on workshop',
                'description' => null,
                'starts_at' => '2026-12-01T10:00',
                'ends_at' => '2026-12-01T11:00',
                'track' => 'Workshop room',
                'capacity' => 18,
                'venue_id' => $venue->id,
                'speaker_ids' => [],
            ]],
        ])
        ->assertRedirect(route('events.schedule.edit', $event));

    $session = EventSession::query()->where('title', 'Hands-on workshop')->firstOrFail();
    expect($session->venue_id)->toBe($venue->id)
        ->and($session->capacity)->toBe(18);

    $this->actingAs($owner)
        ->get(route('events.schedule.edit', $event))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/schedule')
            ->where('event.sessions.0.venue_id', $venue->id)
            ->where('venues.0.name', 'Small Workshop Room'),
        );

    $this->actingAs($owner)
        ->post(route('events.duplicate', $event))
        ->assertRedirect(route('my-events'));

    $duplicate = Event::query()
        ->where('title', 'Copy of '.$event->title)
        ->firstOrFail();
    $duplicateSession = $duplicate->eventSessions()->firstOrFail();
    expect($duplicate->venues->modelKeys())->toBe([$venue->id])
        ->and($duplicateSession->venue_id)->toBe($venue->id);

    $this->actingAs($owner)
        ->put(route('events.update', $event), [
            ...venueEventUpdateData($event),
            'venue_ids' => [],
        ])
        ->assertSessionHasErrors('venue_ids');

    $this->assertDatabaseHas('event_venue', [
        'event_id' => $event->id,
        'venue_id' => $venue->id,
    ]);
});

test('venue addresses and meeting links are required for their venue types', function () {
    ['owner' => $owner] = makeVenueManagementEvent();

    $this->actingAs($owner)
        ->post(route('organization.venues.store'), [
            'name' => 'Missing Address',
            'type' => 'physical',
        ])
        ->assertSessionHasErrors('address');

    $this->actingAs($owner)
        ->post(route('organization.venues.store'), [
            'name' => 'Missing Meeting Link',
            'type' => 'online',
        ])
        ->assertSessionHasErrors('meeting_url');

    $this->assertDatabaseMissing('venues', ['name' => 'Missing Address']);
    $this->assertDatabaseMissing('venues', ['name' => 'Missing Meeting Link']);
});

test('meeting links stay private and are only sent to confirmed attendees', function () {
    $this->travelTo('2026-11-28 00:00:00');
    ['event' => $event, 'owner' => $owner] = makeVenueManagementEvent();
    $meetingLink = 'https://meet.example.test/private-room';
    $venue = Venue::factory()->for($owner->organization)->create([
        'name' => 'Online Auditorium',
        'type' => 'online',
        'address' => null,
        'meeting_url' => $meetingLink,
        'capacity' => null,
    ]);
    $event->venues()->attach($venue->id);
    $session = $event->eventSessions()->create([
        'title' => 'Remote keynote',
        'day_date' => '2026-12-01',
        'starts_at' => Carbon::parse('2026-12-01 10:00', 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse('2026-12-01 11:00', 'Asia/Manila')->utc(),
        'venue_id' => $venue->id,
        'sort_order' => 0,
    ]);

    $this->get(route('events.show', $event->slug))
        ->assertOk()
        ->assertDontSee($meetingLink)
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/show')
            ->where('event.venues.0.name', 'Online Auditorium')
            ->where('event.sessions.0.venue.name', 'Online Auditorium'),
        );

    $confirmedToken = 'confirmed-attendee-token';
    $confirmedRegistration = Registration::factory()
        ->for($event)
        ->create([
            'status' => 'confirmed',
            'management_token_hash' => hash('sha256', $confirmedToken),
        ]);
    $confirmedRegistration->eventSessions()->attach($session->id);

    $this->get(route('registrations.show', [
        'registration' => $confirmedRegistration->id,
        'token' => $confirmedToken,
    ]))->assertInertia(fn (Assert $page) => $page
        ->component('registrations/show')
        ->where('registration.venues.0.meeting_url', $meetingLink)
        ->where('registration.session_options.0.venue.meeting_url', $meetingLink),
    );

    $confirmedWithoutSessionToken = 'confirmed-without-session-token';
    $confirmedWithoutSession = Registration::factory()
        ->for($event)
        ->create([
            'status' => 'confirmed',
            'management_token_hash' => hash('sha256', $confirmedWithoutSessionToken),
        ]);

    $this->get(route('registrations.show', [
        'registration' => $confirmedWithoutSession->id,
        'token' => $confirmedWithoutSessionToken,
    ]))->assertInertia(fn (Assert $page) => $page
        ->component('registrations/show')
        ->where('registration.session_options.0.venue.meeting_url', null),
    );

    $pendingToken = 'pending-attendee-token';
    $pendingRegistration = Registration::factory()
        ->for($event)
        ->create([
            'status' => 'pending',
            'management_token_hash' => hash('sha256', $pendingToken),
        ]);

    $this->get(route('registrations.show', [
        'registration' => $pendingRegistration->id,
        'token' => $pendingToken,
    ]))->assertInertia(fn (Assert $page) => $page
        ->component('registrations/show')
        ->where('registration.venues.0.meeting_url', null)
        ->where('registration.session_options.0.venue.meeting_url', null),
    );
});
