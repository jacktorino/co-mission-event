<?php

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\User;
use App\Notifications\RegistrationStatusNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * @return array{event: Event, owner: User}
 */
function makeRegistrationEvent(array $overrides = []): array
{
    $owner = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Community',
        'slug' => 'community',
        'icon' => 'users',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Community gathering',
        'slug' => 'community-gathering',
        'template' => 'general',
    ]);
    $event = Event::create(array_merge([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Community Gathering',
        'slug' => 'community-gathering-registration',
        'starts_at' => now()->addDay(),
        'capacity' => 1,
        'timezone' => 'Asia/Manila',
        'visibility' => 'public',
        'status' => 'published',
        'registration_requires_approval' => false,
        'registration_questions' => [[
            'id' => 'meal',
            'label' => 'Meal preference',
            'type' => 'single_choice',
            'required' => true,
            'options' => ['Standard', 'Vegetarian'],
        ]],
    ], $overrides));

    return ['event' => $event, 'owner' => $owner];
}

function registerAttendee(
    TestCase $test,
    Event $event,
    string $email,
    string $name = 'Event Attendee',
): TestResponse {
    return $test->post(route('events.registrations.store', $event->slug), [
        'name' => $name,
        'email' => $email,
        'answers' => ['meal' => 'Vegetarian'],
    ]);
}

test('guests register with valid custom answers and receive a status email and history link', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent();

    $response = registerAttendee($this, $event, 'attendee@example.com', 'Avery Attendee');

    $response->assertRedirect();
    $registration = Registration::query()->where('event_id', $event->id)->firstOrFail();
    $confirmationUrl = $response->headers->get('Location');

    expect($registration->name)->toBe('Avery Attendee')
        ->and($registration->email)->toBe('attendee@example.com')
        ->and($registration->status)->toBe('confirmed')
        ->and($registration->answers)->toBe([
            'meal' => ['question' => 'Meal preference', 'value' => 'Vegetarian'],
        ])
        ->and($registration->history)->toHaveCount(1)
        ->and($confirmationUrl)->toBeString()
        ->and($confirmationUrl)->toContain("/registrations/{$registration->id}/");

    Notification::assertSentOnDemand(
        RegistrationStatusNotification::class,
        fn (RegistrationStatusNotification $notification, array $channels, object $notifiable): bool => $notification->status === 'confirmed'
            && $notification->eventTitle === $event->title
            && $notifiable->routes['mail'] === 'attendee@example.com',
    );

    $this->get((string) $confirmationUrl)
        ->assertInertia(fn (Assert $page) => $page
            ->component('registrations/show')
            ->where('registration.status', 'confirmed')
            ->where('registration.answers.0.answer', 'Vegetarian')
            ->has('registration.history', 1),
        );
});

test('approval reserves capacity and cancellation promotes the oldest waitlisted attendee', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent([
        'registration_requires_approval' => true,
    ]);

    $firstResponse = registerAttendee($this, $event, 'first@example.com', 'First Attendee');
    $secondResponse = registerAttendee($this, $event, 'second@example.com', 'Second Attendee');
    $first = Registration::query()->where('email', 'first@example.com')->firstOrFail();
    $second = Registration::query()->where('email', 'second@example.com')->firstOrFail();

    expect($first->status)->toBe('pending')
        ->and($second->status)->toBe('waitlisted');

    $this->actingAs($owner)
        ->post(route('events.registrations.approve', [
            'event' => $event->id,
            'registration' => $first->id,
        ]))
        ->assertRedirect();

    expect($first->fresh()->status)->toBe('confirmed');

    $this->post(route('events.registrations.cancel', [
        'event' => $event->id,
        'registration' => $first->id,
    ]))->assertRedirect();

    expect($first->fresh()->status)->toBe('cancelled')
        ->and($second->fresh()->status)->toBe('pending')
        ->and($second->fresh()->history)->toHaveCount(2);

    Notification::assertSentOnDemandTimes(RegistrationStatusNotification::class, 5);
    expect($firstResponse->headers->get('Location'))->toContain(
        "/registrations/{$first->id}/",
    )->and($secondResponse->headers->get('Location'))->toContain(
        "/registrations/{$second->id}/",
    );
});

test('attendees can cancel using their private registration link and retain status history', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent();

    $response = registerAttendee($this, $event, 'cancel@example.com');
    $registration = Registration::query()->where('email', 'cancel@example.com')->firstOrFail();
    $confirmationUrl = (string) $response->headers->get('Location');
    $path = (string) parse_url($confirmationUrl, PHP_URL_PATH);
    preg_match('~/registrations/\d+/([A-Za-z0-9]+)$~', $path, $matches);
    $token = $matches[1] ?? '';

    $this->get(route('registrations.show', [
        'registration' => $registration->id,
        'token' => 'invalid-token',
    ]))->assertNotFound();

    $this->post(route('registrations.cancel', [
        'event' => $event->id,
        'registration' => $registration->id,
        'token' => $token,
    ]))->assertRedirect();

    expect($registration->fresh()->status)->toBe('cancelled')
        ->and($registration->fresh()->history)->toHaveCount(2);
});

test('duplicate guest email is rejected regardless of case and whitespace', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent();

    registerAttendee($this, $event, 'same@example.com')->assertRedirect();

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Another attendee',
        'email' => ' SAME@example.com ',
        'answers' => ['meal' => 'Standard'],
    ])->assertSessionHasErrors([
        'email' => 'This email is already registered for the event.',
    ]);

    $this->assertDatabaseCount('registrations', 1);
    Notification::assertSentOnDemandTimes(RegistrationStatusNotification::class, 1);
});

test('custom question choices are validated before creating a registration', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent();

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Invalid answer',
        'email' => 'invalid@example.com',
        'answers' => ['meal' => 'Not a choice'],
    ])->assertSessionHasErrors('answers.meal');

    $this->assertDatabaseCount('registrations', 0);
    Notification::assertNothingSent();
});

test('registration management is restricted to the event organization and managers', function () {
    $this->travelTo('2026-11-29 05:00:00');
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $member = User::factory()->for($owner->organization)->create([
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);
    $otherOrganization = Organization::factory()->create();
    $otherOwner = User::factory()->for($otherOrganization)->state([
        'organization_role' => 'owner',
        'organization_permissions' => Organization::PERMISSIONS,
    ])->create();

    $this->actingAs($member)
        ->get(route('events.registrations.index', $event->id))
        ->assertForbidden();

    $this->actingAs($otherOwner)
        ->get(route('events.registrations.index', $event->id))
        ->assertNotFound();
});

test('registration is unavailable for unpublished or private events', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent(['status' => 'draft']);

    $this->get(route('events.show', $event->slug))->assertNotFound();
    registerAttendee($this, $event, 'draft@example.com')->assertNotFound();

    $event->update(['status' => 'published', 'visibility' => 'private']);
    $this->get(route('events.show', $event->slug))->assertNotFound();

    $this->assertDatabaseCount('registrations', 0);
    Notification::assertNothingSent();
});
