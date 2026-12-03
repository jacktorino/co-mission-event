<?php

use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketType;
use App\Notifications\RegistrationTicketNotification;
use App\Services\RegistrationTicketDeliveryService;
use Illuminate\Support\Facades\Notification;

test('confirmed free registrations receive one QR ticket email', function () {
    Notification::fake();
    $event = Event::factory()->create();
    $registration = Registration::factory()->for($event)->create([
        'status' => 'confirmed',
        'email' => 'attendee@example.com',
    ]);

    $delivery = app(RegistrationTicketDeliveryService::class)
        ->sendConfirmation($event, $registration, 'management-token');

    expect($delivery?->status)->toBe('sent')
        ->and($delivery?->attempt_count)->toBe(1);
    Notification::assertSentOnDemand(
        RegistrationTicketNotification::class,
        fn (RegistrationTicketNotification $notification, array $channels, object $notifiable): bool => $notifiable->routes['mail'] === 'attendee@example.com'
            && $notification->eventTitle === $event->title,
    );
    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $registration->id,
        'kind' => 'ticket_confirmation',
    ]);
});

test('pending registrations do not receive an automatic QR ticket email', function () {
    Notification::fake();
    $event = Event::factory()->create();
    $registration = Registration::factory()->for($event)->create(['status' => 'pending']);

    $delivery = app(RegistrationTicketDeliveryService::class)
        ->sendConfirmation($event, $registration, 'management-token');

    expect($delivery)->toBeNull();
    Notification::assertNothingSent();
    $this->assertDatabaseMissing('registration_ticket_emails', [
        'registration_id' => $registration->id,
    ]);
});

test('paid events require a paid order before sending the QR ticket', function () {
    Notification::fake();
    $event = Event::factory()->create();
    TicketType::factory()->for($event)->create(['price_cents' => 1500]);
    $registration = Registration::factory()->for($event)->create(['status' => 'confirmed']);

    $delivery = app(RegistrationTicketDeliveryService::class)
        ->sendConfirmation($event, $registration, 'management-token');

    expect($delivery)->toBeNull();
    Notification::assertNothingSent();
});

test('repeated ticket confirmation triggers do not send a duplicate', function () {
    Notification::fake();
    $event = Event::factory()->create();
    $registration = Registration::factory()->for($event)->create(['status' => 'confirmed']);
    $service = app(RegistrationTicketDeliveryService::class);

    $service->sendConfirmation($event, $registration, 'management-token');
    $service->sendConfirmation($event, $registration->fresh(), 'management-token');

    Notification::assertSentOnDemandTimes(RegistrationTicketNotification::class, 1);
    $this->assertDatabaseHas('registration_ticket_emails', [
        'registration_id' => $registration->id,
        'attempt_count' => 1,
        'status' => 'sent',
    ]);
});

test('organizers can preview and resend a confirmed registration QR ticket', function () {
    Notification::fake();
    $event = Event::factory()->create();
    $registration = Registration::factory()->for($event)->create(['status' => 'confirmed']);
    $owner = $event->organizer()->firstOrFail();

    $this->actingAs($owner)
        ->get(route('events.registrations.ticket-qr', [
            'event' => $event,
            'registration' => $registration,
        ]))
        ->assertOk()
        ->assertHeader('content-type', 'image/svg+xml; charset=UTF-8')
        ->assertSee('<svg', false);

    $this->actingAs($owner)
        ->post(route('events.registrations.ticket-email', [
            'event' => $event,
            'registration' => $registration,
        ]))
        ->assertRedirect()
        ->assertSessionHas('success', 'The QR ticket email was sent again.');

    Notification::assertSentOnDemand(RegistrationTicketNotification::class);
});
test('example', function () {
    $response = $this->get('/');

    $response->assertStatus(200);
});
