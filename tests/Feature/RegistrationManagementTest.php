<?php

use App\Models\AttendeeCommunication;
use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\User;
use App\Notifications\AttendeeMessageNotification;
use App\Notifications\RegistrationStatusNotification;
use Illuminate\Http\UploadedFile;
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

    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $registration->id,
        'recipient_email' => 'attendee@example.com',
        'kind' => 'registration_status',
        'subject' => "Registration update for {$event->title}",
        'body' => 'Your place is confirmed.',
    ]);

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
    $this->assertDatabaseCount('attendee_communications', 5);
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

test('organizers can segment attendees and update attendance status', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();

    registerAttendee($this, $event, 'avery@example.com', 'Avery Attendee')->assertRedirect();
    $registration = Registration::query()->where('email', 'avery@example.com')->firstOrFail();

    $this->actingAs($owner)
        ->post(route('events.attendees.check-in', [
            'event' => $event->id,
            'registration' => $registration->id,
        ]))
        ->assertRedirect();

    $this->assertDatabaseHas('checkins', [
        'registration_id' => $registration->id,
        'scanned_by' => $owner->id,
        'entry_point' => 'Manual check-in',
        'method' => 'manual',
    ]);

    $this->actingAs($owner)
        ->get(route('events.attendees.index', [
            'event' => $event->id,
            'search' => 'Avery',
            'status' => 'confirmed',
            'attendance' => 'attended',
        ]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/attendees/index')
            ->where('filters.search', 'Avery')
            ->where('filters.status', 'confirmed')
            ->where('filters.attendance', 'attended')
            ->where('attendees.data.0.id', $registration->id)
            ->has('attendees.data', 1),
        );

    $this->actingAs($owner)
        ->delete(route('events.attendees.undo-check-in', [
            'event' => $event->id,
            'registration' => $registration->id,
        ]))
        ->assertRedirect();

    $this->assertDatabaseMissing('checkins', [
        'registration_id' => $registration->id,
    ]);
    expect($registration->fresh()->checked_in_at)->toBeNull();
});

test('attendees receive a private digital ticket QR code', function () {
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent();

    $response = registerAttendee($this, $event, 'ticket@example.com', 'Ticket Attendee');
    $registration = Registration::query()
        ->where('email', 'ticket@example.com')
        ->firstOrFail();
    $confirmationUrl = (string) $response->headers->get('Location');
    preg_match('~/registrations/\d+/([A-Za-z0-9]+)$~', (string) parse_url($confirmationUrl, PHP_URL_PATH), $matches);
    $token = $matches[1] ?? '';

    $this->get(route('registrations.show', [
        'registration' => $registration->id,
        'token' => $token,
    ]))->assertInertia(fn (Assert $page) => $page
        ->component('registrations/show')
        ->where('registration.qr_code_url', route('registrations.qr', [
            'registration' => $registration->id,
            'token' => $token,
        ])),
    );

    $this->get(route('registrations.qr', [
        'registration' => $registration->id,
        'token' => $token,
    ]))
        ->assertOk()
        ->assertHeader('Content-Type', 'image/svg+xml; charset=UTF-8')
        ->assertSee('<svg', false);

    $this->get(route('registrations.qr', [
        'registration' => $registration->id,
        'token' => 'wrong-token',
    ]))->assertNotFound();
});

test('QR check-ins are idempotent and reports include entry points', function () {
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $registration = Registration::factory()->for($event)->create([
        'name' => 'QR Attendee',
    ]);
    $firstScan = [
        'entry_point' => 'North gate',
        'checkins' => [[
            'client_id' => 'scan-one',
            'qr_token' => $registration->qr_token,
            'method' => 'qr',
            'scanned_at' => '2026-11-29T05:00:00+08:00',
        ]],
    ];

    $this->actingAs($owner)
        ->postJson(route('events.attendees.sync', $event->id), $firstScan)
        ->assertOk()
        ->assertJsonPath('results.0.status', 'checked_in');

    $this->assertDatabaseHas('checkins', [
        'registration_id' => $registration->id,
        'scanned_by' => $owner->id,
        'entry_point' => 'North gate',
        'method' => 'qr',
    ]);

    $this->actingAs($owner)
        ->postJson(route('events.attendees.sync', $event->id), [
            'entry_point' => 'North gate',
            'checkins' => [[
                ...$firstScan['checkins'][0],
                'client_id' => 'scan-two',
            ]],
        ])
        ->assertOk()
        ->assertJsonPath('results.0.status', 'already_checked_in');

    $this->assertDatabaseCount('checkins', 1);

    $this->actingAs($owner)
        ->get(route('events.attendees.check-in.index', $event->id))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/check-in/index')
            ->where('report.eligible', 1)
            ->where('report.checked_in', 1)
            ->where('report.by_entry_point.0.entry_point', 'North gate')
            ->where('report.by_entry_point.0.count', 1)
            ->where('report.recent.0.method', 'qr'),
        );
});

test('offline roster includes only confirmed attendees and omits email addresses', function () {
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $confirmed = Registration::factory()->for($event)->create([
        'name' => 'Eligible Attendee',
        'email' => 'eligible@example.com',
    ]);
    Registration::factory()->for($event)->create([
        'status' => 'waitlisted',
        'email' => 'waitlisted@example.com',
    ]);

    $response = $this->actingAs($owner)
        ->getJson(route('events.attendees.roster', $event->id));

    $response->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $confirmed->id)
        ->assertJsonPath('data.0.qr_token', $confirmed->qr_token)
        ->assertJsonMissing(['email' => 'eligible@example.com'])
        ->assertJsonMissing(['email' => 'waitlisted@example.com']);
});

test('paid ticket attendees need verified payment before offline roster and check-in', function () {
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $event->ticketTypes()->create([
        'name' => 'Paid admission',
        'category' => 'standard',
        'price_cents' => 5000,
        'is_active' => true,
    ]);
    $registration = Registration::factory()->for($event)->create();

    $this->actingAs($owner)
        ->getJson(route('events.attendees.roster', $event->id))
        ->assertOk()
        ->assertJsonCount(0, 'data');

    $this->actingAs($owner)
        ->postJson(route('events.attendees.sync', $event->id), [
            'entry_point' => 'Main entrance',
            'checkins' => [[
                'client_id' => 'unpaid-ticket',
                'qr_token' => $registration->qr_token,
                'method' => 'qr',
                'scanned_at' => '2026-11-29T05:00:00+08:00',
            ]],
        ])
        ->assertOk()
        ->assertJsonPath('results.0.status', 'not_eligible')
        ->assertJsonPath(
            'results.0.message',
            'A verified ticket order is required before checking in.',
        );

    $this->assertDatabaseMissing('checkins', [
        'registration_id' => $registration->id,
    ]);
});

test('check-in sync rejects tickets from another event and ineligible registrations', function () {
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $otherEvent = $event->replicate();
    $otherEvent->slug = 'another-event-registration';
    $otherEvent->save();
    $foreignRegistration = Registration::factory()->for($otherEvent)->create();
    $waitlisted = Registration::factory()->for($event)->create([
        'status' => 'waitlisted',
    ]);

    $this->actingAs($owner)
        ->postJson(route('events.attendees.sync', $event->id), [
            'entry_point' => 'Main entrance',
            'checkins' => [
                [
                    'client_id' => 'foreign-ticket',
                    'qr_token' => $foreignRegistration->qr_token,
                    'method' => 'qr',
                    'scanned_at' => '2026-11-29T05:00:00+08:00',
                ],
                [
                    'client_id' => 'waitlisted-ticket',
                    'qr_token' => $waitlisted->qr_token,
                    'method' => 'qr',
                    'scanned_at' => '2026-11-29T05:00:00+08:00',
                ],
            ],
        ])
        ->assertOk()
        ->assertJsonPath('results.0.status', 'invalid')
        ->assertJsonPath('results.1.status', 'not_eligible');

    $this->assertDatabaseCount('checkins', 0);
});

test('check-in scanner is hidden from other organizations', function () {
    ['event' => $event] = makeRegistrationEvent();
    $otherOrganization = Organization::factory()->create();
    $otherOwner = User::factory()->for($otherOrganization)->state([
        'organization_role' => 'owner',
        'organization_permissions' => Organization::PERMISSIONS,
    ])->create();

    $this->actingAs($otherOwner)
        ->get(route('events.attendees.check-in.index', $event->id))
        ->assertNotFound();

    $this->actingAs($otherOwner)
        ->get(route('events.attendees.roster', $event->id))
        ->assertNotFound();
});

test('organizers cannot mark waitlisted attendees as attended', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();

    registerAttendee($this, $event, 'first@example.com')->assertRedirect();
    registerAttendee($this, $event, 'waitlisted@example.com')->assertRedirect();
    $waitlisted = Registration::query()
        ->where('email', 'waitlisted@example.com')
        ->firstOrFail();

    $this->actingAs($owner)
        ->post(route('events.attendees.check-in', [
            'event' => $event->id,
            'registration' => $waitlisted->id,
        ]))
        ->assertSessionHasErrors([
            'attendee' => 'Only confirmed attendees can be marked as attended.',
        ]);

    $this->assertDatabaseMissing('checkins', [
        'registration_id' => $waitlisted->id,
    ]);
});

test('attendee CSV import respects capacity skips duplicates and exports filtered safe data', function () {
    Notification::fake();
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $file = UploadedFile::fake()->createWithContent(
        'attendees.csv',
        "name,email\n\"=SUM(1,1)\",first@example.com\nSecond Attendee,second@example.com\nDuplicate,FIRST@example.com\n",
    );

    $this->actingAs($owner)
        ->post(route('events.attendees.import', $event->id), ['file' => $file])
        ->assertRedirect()
        ->assertSessionHas(
            'success',
            'Imported 2 attendees (1 waitlisted); 1 duplicates skipped. No emails were sent.',
        );

    $first = Registration::query()->where('email', 'first@example.com')->firstOrFail();
    $second = Registration::query()->where('email', 'second@example.com')->firstOrFail();

    expect($first->status)->toBe('confirmed')
        ->and($first->name)->toBe('=SUM(1,1)')
        ->and($second->status)->toBe('waitlisted');
    Notification::assertNothingSent();

    $response = $this->actingAs($owner)
        ->get(route('events.attendees.export', [
            'event' => $event->id,
            'status' => 'confirmed',
        ]));

    $response->assertDownload("attendees-{$event->slug}.csv");
    expect($response->streamedContent())
        ->toContain("'=SUM(1,1)")
        ->toContain('first@example.com')
        ->not->toContain('second@example.com');
});

test('attendee import rejects CSV files without required columns', function () {
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();
    $file = UploadedFile::fake()->createWithContent(
        'attendees.csv',
        "full_name,address\nAvery Attendee,avery@example.com\n",
    );

    $this->actingAs($owner)
        ->post(route('events.attendees.import', $event->id), ['file' => $file])
        ->assertSessionHasErrors('file');

    $this->assertDatabaseCount('registrations', 0);
});

test('attendee profiles show communication history and organizers can email attendees', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event, 'owner' => $owner] = makeRegistrationEvent();

    registerAttendee($this, $event, 'avery@example.com', 'Avery Attendee')->assertRedirect();
    $registration = Registration::query()->where('email', 'avery@example.com')->firstOrFail();

    $this->actingAs($owner)
        ->get(route('events.attendees.show', [
            'event' => $event->id,
            'registration' => $registration->id,
        ]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/attendees/show')
            ->where('attendee.name', 'Avery Attendee')
            ->has('communications', 1)
            ->where('communications.0.kind', 'registration_status'),
        );

    $this->actingAs($owner)
        ->post(route('events.attendees.communications.store', [
            'event' => $event->id,
            'registration' => $registration->id,
        ]), [
            'subject' => 'Arrival details',
            'message' => 'Use the north entrance.',
        ])
        ->assertRedirect();

    $communication = AttendeeCommunication::query()
        ->where('registration_id', $registration->id)
        ->where('kind', 'organizer_message')
        ->firstOrFail();

    expect($communication->recipient_email)->toBe('avery@example.com')
        ->and($communication->subject)->toBe('Arrival details')
        ->and($communication->body)->toBe('Use the north entrance.')
        ->and($communication->sent_by_user_id)->toBe($owner->id);

    Notification::assertSentOnDemand(
        AttendeeMessageNotification::class,
        fn (AttendeeMessageNotification $notification, array $channels, object $notifiable): bool => $notification->subject === 'Arrival details'
            && $notification->message === 'Use the north entrance.'
            && $notifiable->routes['mail'] === 'avery@example.com',
    );
    Notification::assertSentOnDemandTimes(RegistrationStatusNotification::class, 1);
});

test('attendee message notifications escape organizer supplied content', function () {
    $notification = new AttendeeMessageNotification(
        'Avery Attendee',
        'Community Gathering',
        '<script>subject</script>',
        '<script>alert(1)</script>',
    );

    $rendered = (string) $notification->toMail((object) [])->render();

    expect($rendered)
        ->toContain('&lt;script&gt;')
        ->not->toContain('<script>');
});

test('attendee profiles are not visible across organizations', function () {
    $this->travelTo('2026-11-29 05:00:00');
    Notification::fake();
    ['event' => $event] = makeRegistrationEvent();
    registerAttendee($this, $event, 'private@example.com')->assertRedirect();
    $registration = Registration::query()->where('email', 'private@example.com')->firstOrFail();
    $otherOrganization = Organization::factory()->create();
    $otherOwner = User::factory()->for($otherOrganization)->state([
        'organization_role' => 'owner',
        'organization_permissions' => Organization::PERMISSIONS,
    ])->create();

    $this->actingAs($otherOwner)
        ->get(route('events.attendees.show', [
            'event' => $event->id,
            'registration' => $registration->id,
        ]))
        ->assertNotFound();

    $this->actingAs($otherOwner)
        ->get(route('events.attendees.export', $event->id))
        ->assertNotFound();
});
