<?php

use App\Models\Event;
use App\Models\EventSession;
use App\Models\User;
use App\Models\Venue;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

function makeAvailabilityEvent(
    User $owner,
    string $title,
    string $startsAt,
    string $endsAt,
): Event {
    return Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'title' => $title,
        'venue' => null,
        'starts_at' => Carbon::parse($startsAt, 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse($endsAt, 'Asia/Manila')->utc(),
        'timezone' => 'Asia/Manila',
    ]);
}

function makeAvailabilitySession(
    Event $event,
    Venue $venue,
    string $startsAt,
    string $endsAt,
): EventSession {
    $start = Carbon::parse($startsAt, $event->timezone);

    return $event->eventSessions()->create([
        'venue_id' => $venue->id,
        'title' => 'Reserved session',
        'day_date' => $start->toDateString(),
        'starts_at' => $start->copy()->utc(),
        'ends_at' => Carbon::parse($endsAt, $event->timezone)->utc(),
    ]);
}

beforeEach(function (): void {
    $this->travelTo('2027-01-01 00:00:00');
    $this->owner = User::factory()->organizationOwner()->create();
    $this->event = makeAvailabilityEvent(
        $this->owner,
        'Current conference',
        '2027-05-20 08:00',
        '2027-05-20 20:00',
    );
    $this->venue = Venue::factory()
        ->for($this->owner->organization)
        ->create(['name' => 'City Hall']);
});

test('event creation rejects an overlapping booking by venue name but allows adjacent times', function () {
    $otherEvent = makeAvailabilityEvent(
        $this->owner,
        'Other conference',
        '2027-05-20 08:00',
        '2027-05-20 20:00',
    );
    makeAvailabilitySession(
        $otherEvent,
        $this->venue,
        '2027-05-20 10:00',
        '2027-05-20 11:00',
    );

    $payload = [
        'event_type_id' => $this->event->event_type_id,
        'title' => 'New event',
        'venue' => 'City Hall',
        'starts_at' => '2027-05-20T10:30',
        'ends_at' => '2027-05-20T11:30',
        'timezone' => 'Asia/Manila',
        'visibility' => 'public',
    ];

    $this->actingAs($this->owner)
        ->post(route('events.store'), $payload)
        ->assertSessionHasErrors([
            'starts_at' => 'The event time overlaps an existing booking at this venue.',
        ]);

    $this->actingAs($this->owner)
        ->post(route('events.store'), [
            ...$payload,
            'title' => 'Adjacent event',
            'starts_at' => '2027-05-20T11:00',
            'ends_at' => '2027-05-20T12:00',
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('events', ['title' => 'Adjacent event']);
});

test('event edits reject overlaps at assigned venues', function () {
    $this->event->venues()->attach($this->venue->id);
    $otherEvent = makeAvailabilityEvent(
        $this->owner,
        'Other venue event',
        '2027-05-20 10:00',
        '2027-05-20 11:00',
    );
    $otherEvent->venues()->attach($this->venue->id);

    $this->actingAs($this->owner)
        ->put(route('events.update', $this->event), [
            'title' => $this->event->title,
            'venue' => $this->event->venue,
            'venue_ids' => [$this->venue->id],
            'starts_at' => '2027-05-20T10:30',
            'ends_at' => '2027-05-20T11:30',
            'timezone' => 'Asia/Manila',
            'visibility' => 'public',
        ])
        ->assertSessionHasErrors([
            'starts_at' => 'The event time overlaps an existing booking at this venue.',
        ]);
});

test('session scheduling blocks venue overlaps and keeps non-overlapping times available that day', function () {
    $this->event->venues()->attach($this->venue->id);
    $otherEvent = makeAvailabilityEvent(
        $this->owner,
        'Other agenda',
        '2027-05-20 08:00',
        '2027-05-20 20:00',
    );
    $reservedSession = makeAvailabilitySession(
        $otherEvent,
        $this->venue,
        '2027-05-20 10:00',
        '2027-05-20 11:00',
    );
    $session = [
        'title' => 'Workshop',
        'description' => null,
        'starts_at' => '2027-05-20T10:30',
        'ends_at' => '2027-05-20T11:30',
        'track' => 'Workshop room',
        'capacity' => null,
        'venue_id' => $this->venue->id,
        'speaker_ids' => [],
    ];

    $this->actingAs($this->owner)
        ->get(route('events.schedule.edit', $this->event))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/schedule')
            ->where(
                'availabilityBookings.0.starts_at',
                $reservedSession->starts_at->toIso8601String(),
            )
            ->where('availabilityBookings.0.venue_id', $this->venue->id),
        );

    $this->actingAs($this->owner)
        ->put(route('events.schedule.update', $this->event), [
            'sessions' => [$session],
        ])
        ->assertSessionHasErrors([
            'sessions.0.starts_at' => 'This venue is already booked during this session.',
        ]);

    $this->actingAs($this->owner)
        ->put(route('events.schedule.update', $this->event), [
            'sessions' => [[
                ...$session,
                'starts_at' => '2027-05-20T11:00',
                'ends_at' => '2027-05-20T12:00',
            ]],
        ])
        ->assertRedirect(route('events.schedule.edit', $this->event));
});

test('ticket sales date pickers reject selected instants inside venue bookings', function () {
    $this->event->venues()->attach($this->venue->id);
    $otherEvent = makeAvailabilityEvent(
        $this->owner,
        'Other ticketing conflict',
        '2027-05-20 08:00',
        '2027-05-20 20:00',
    );
    makeAvailabilitySession(
        $otherEvent,
        $this->venue,
        '2027-05-20 10:00',
        '2027-05-20 11:00',
    );
    $ticket = [
        'name' => 'General admission',
        'category' => 'standard',
        'description' => null,
        'price' => '0',
        'quantity_limit' => null,
        'sales_starts_at' => '2027-05-20T10:30',
        'sales_ends_at' => null,
        'is_active' => true,
    ];

    $this->actingAs($this->owner)
        ->put(route('events.tickets.update', $this->event), [
            'tickets' => [$ticket],
        ])
        ->assertSessionHasErrors([
            'tickets.0.sales_starts_at' => 'The selected time overlaps an existing booking at this venue.',
        ]);

    $this->actingAs($this->owner)
        ->put(route('events.tickets.update', $this->event), [
            'tickets' => [[
                ...$ticket,
                'sales_starts_at' => '2027-05-20T11:00',
            ]],
        ])
        ->assertRedirect();
});
