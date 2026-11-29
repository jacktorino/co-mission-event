<?php

use App\Models\Event;
use App\Models\Registration;
use App\Notifications\EventNoticeNotification;
use App\Notifications\RegistrationStatusNotification;
use App\Services\NotificationTemplateService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

function notificationTemplatePayload(): array
{
    return collect(app(NotificationTemplateService::class)->defaults())
        ->map(fn (array $template): array => [
            'subject' => $template['subject'],
            'body' => $template['body'],
        ])
        ->all();
}

function notificationRegistration(
    Event $event,
    string $email,
    string $status = 'confirmed',
    ?string $token = null,
): Registration {
    return Registration::factory()->for($event)->create([
        'name' => 'Avery Attendee',
        'email' => $email,
        'status' => $status,
        'management_token_hash' => hash('sha256', $token ?? $email),
    ]);
}

test('organizations can customize registration templates and templates stay isolated', function () {
    Notification::fake();
    $event = Event::factory()->create();
    $otherEvent = Event::factory()->create();
    $owner = $event->organizer()->firstOrFail();
    $otherOwner = $otherEvent->organizer()->firstOrFail();
    $templates = notificationTemplatePayload();
    $templates['registration_confirmation'] = [
        'subject' => 'Welcome {attendee_name} to {event_title}',
        'body' => 'You are confirmed, {attendee_name}.',
    ];

    $this->actingAs($owner)
        ->put(route('organization.notifications.update'), ['templates' => $templates])
        ->assertRedirect();

    $this->assertDatabaseHas('organization_notification_templates', [
        'organization_id' => $owner->organization_id,
        'type' => 'registration_confirmation',
        'subject' => 'Welcome {attendee_name} to {event_title}',
    ]);

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Avery Attendee',
        'email' => 'avery@example.com',
    ])->assertRedirect();

    $registration = Registration::query()
        ->where('email', 'avery@example.com')
        ->firstOrFail();

    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $registration->id,
        'kind' => 'registration_status',
        'subject' => 'Welcome Avery Attendee to '.$event->title,
        'body' => 'You are confirmed, Avery Attendee.',
    ]);

    Notification::assertSentOnDemand(
        RegistrationStatusNotification::class,
        fn (RegistrationStatusNotification $notification): bool => $notification->subjectLine()
            === 'Welcome Avery Attendee to '.$event->title
            && $notification->statusMessage() === 'You are confirmed, Avery Attendee.',
    );

    $this->actingAs($otherOwner)
        ->get(route('organization.notifications.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('organization/notifications')
            ->where('templates.0.subject', 'Registration update for {event_title}'),
        );

    $invalidTemplates = notificationTemplatePayload();
    $invalidTemplates['registration_confirmation']['subject'] = 'Welcome {unknown_value}';

    $this->actingAs($owner)
        ->put(route('organization.notifications.update'), ['templates' => $invalidTemplates])
        ->assertSessionHasErrors('templates.registration_confirmation.subject');

    $this->assertDatabaseHas('organization_notification_templates', [
        'organization_id' => $owner->organization_id,
        'type' => 'registration_confirmation',
        'subject' => 'Welcome {attendee_name} to {event_title}',
    ]);
});

test('announcements reach active registrants and appear in their private communication inbox', function () {
    Notification::fake();
    $event = Event::factory()->create();
    $owner = $event->organizer()->firstOrFail();
    $registrations = collect([
        notificationRegistration($event, 'confirmed@example.com', 'confirmed', 'attendee-token'),
        notificationRegistration($event, 'pending@example.com', 'pending'),
        notificationRegistration($event, 'waitlisted@example.com', 'waitlisted'),
        notificationRegistration($event, 'cancelled@example.com', 'cancelled'),
        notificationRegistration($event, 'rejected@example.com', 'rejected'),
    ]);

    $this->actingAs($owner)
        ->post(route('events.notifications.announcements.store', $event), [
            'subject' => 'Arrival details',
            'message' => 'Use the north entrance.',
        ])
        ->assertRedirect()
        ->assertSessionHas('success', 'Announcement emailed to 3 registrants.');

    Notification::assertSentOnDemandTimes(EventNoticeNotification::class, 3);
    Notification::assertSentOnDemand(
        EventNoticeNotification::class,
        fn (EventNoticeNotification $notification, array $channels, object $notifiable): bool => $notification->subject
            === 'Announcement: Arrival details - '.$event->title
            && $notification->message === "Use the north entrance.\n\nEvent: {$event->title}\n".route('events.show', $event->slug)
            && $notifiable->routes['mail'] === 'confirmed@example.com',
    );

    $this->assertDatabaseCount('attendee_communications', 3);
    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $registrations[0]->id,
        'sent_by_user_id' => $owner->id,
        'kind' => 'event_announcement',
        'subject' => 'Announcement: Arrival details - '.$event->title,
    ]);

    $this->get(route('registrations.show', [
        'registration' => $registrations[0]->id,
        'token' => 'attendee-token',
    ]))->assertInertia(fn (Assert $page) => $page
        ->component('registrations/show')
        ->where('registration.communications.0.subject', 'Announcement: Arrival details - '.$event->title)
        ->where('registration.communications.0.body', "Use the north entrance.\n\nEvent: {$event->title}\n".route('events.show', $event->slug)),
    );
});

test('event reminders send once to confirmed attendees during the 24-hour window', function () {
    Notification::fake();
    $this->travelTo('2026-11-29 05:00:00');
    $event = Event::factory()->create([
        'starts_at' => now()->addHours(12),
        'ends_at' => now()->addHours(14),
    ]);
    $confirmed = notificationRegistration($event, 'confirmed@example.com');
    notificationRegistration($event, 'pending@example.com', 'pending');
    $outsideWindow = Event::factory()->create([
        'starts_at' => now()->addHours(30),
        'ends_at' => now()->addHours(32),
    ]);
    notificationRegistration($outsideWindow, 'later@example.com');

    $this->artisan('events:send-reminders')->assertSuccessful();

    Notification::assertSentOnDemandTimes(EventNoticeNotification::class, 1);
    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $confirmed->id,
        'kind' => 'event_reminder',
    ]);
    expect($event->fresh()->reminder_sent_at)->not->toBeNull()
        ->and($outsideWindow->fresh()->reminder_sent_at)->toBeNull();

    $this->artisan('events:send-reminders')->assertSuccessful();

    Notification::assertSentOnDemandTimes(EventNoticeNotification::class, 1);
    $this->assertDatabaseCount('attendee_communications', 1);
});

test('agenda edits notify attendees only when the schedule changes', function () {
    Notification::fake();
    $this->travelTo('2026-11-28 00:00:00');
    $event = Event::factory()->create([
        'starts_at' => Carbon::parse('2026-12-01 09:00', 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse('2026-12-01 18:00', 'Asia/Manila')->utc(),
        'timezone' => 'Asia/Manila',
    ]);
    $owner = $event->organizer()->firstOrFail();
    $attendee = notificationRegistration($event, 'attendee@example.com');
    $session = $event->eventSessions()->create([
        'title' => 'Opening session',
        'day_date' => '2026-12-01',
        'starts_at' => Carbon::parse('2026-12-01 10:00', 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse('2026-12-01 11:00', 'Asia/Manila')->utc(),
        'track' => 'Main stage',
        'capacity' => null,
        'speakers' => [],
        'sort_order' => 0,
    ]);
    $sessionInput = [
        'id' => $session->id,
        'title' => 'Updated opening session',
        'description' => null,
        'starts_at' => '2026-12-01T10:00',
        'ends_at' => '2026-12-01T11:00',
        'track' => 'Main stage',
        'capacity' => null,
        'venue_id' => null,
        'speakers' => [],
    ];

    $this->actingAs($owner)
        ->put(route('events.schedule.update', $event), ['sessions' => [$sessionInput]])
        ->assertRedirect();

    Notification::assertSentOnDemand(
        EventNoticeNotification::class,
        fn (EventNoticeNotification $notification, array $channels, object $notifiable): bool => $notification->subject
            === 'Schedule update for '.$event->title
            && str_contains($notification->message, 'Updated: Updated opening session')
            && $notifiable->routes['mail'] === 'attendee@example.com',
    );
    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $attendee->id,
        'kind' => 'schedule_change',
    ]);

    $this->put(route('events.schedule.update', $event), ['sessions' => [$sessionInput]])
        ->assertRedirect();

    Notification::assertSentOnDemandTimes(EventNoticeNotification::class, 1);
});

test('changing event dates notifies attendees and resets its reminder marker', function () {
    Notification::fake();
    $this->travelTo('2026-11-28 00:00:00');
    $event = Event::factory()->create([
        'starts_at' => Carbon::parse('2026-12-01 09:00', 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse('2026-12-01 18:00', 'Asia/Manila')->utc(),
        'timezone' => 'Asia/Manila',
        'reminder_sent_at' => now()->subHour(),
    ]);
    $owner = $event->organizer()->firstOrFail();
    $attendee = notificationRegistration($event, 'attendee@example.com');

    $this->actingAs($owner)
        ->put(route('events.update', $event), [
            'title' => $event->title,
            'description' => $event->description,
            'venue' => $event->venue,
            'starts_at' => '2026-12-01T10:00',
            'ends_at' => '2026-12-01T18:00',
            'capacity' => $event->capacity,
            'timezone' => 'Asia/Manila',
            'visibility' => 'public',
            'registration_requires_approval' => false,
            'registration_questions' => [],
        ])
        ->assertRedirect(route('my-events'));

    Notification::assertSentOnDemand(
        EventNoticeNotification::class,
        fn (EventNoticeNotification $notification, array $channels, object $notifiable): bool => str_contains(
            $notification->message,
            'Start time changed from',
        ) && $notifiable->routes['mail'] === 'attendee@example.com',
    );
    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $attendee->id,
        'kind' => 'schedule_change',
    ]);
    expect($event->fresh()->reminder_sent_at)->toBeNull();
});
