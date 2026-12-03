<?php

use App\Models\Registration;
use App\Models\RegistrationTicketEmail;
use App\Models\RegistrationTicketEvent;

test('ticket lifecycle and delivery records remain linked to the registration and event', function () {
    $registration = Registration::factory()->create();
    $event = $registration->event;

    $ticketEvent = $registration->ticketEvents()->create([
        'event_id' => $event->id,
        'ticket_version' => $registration->ticket_version,
        'action' => 'generated',
        'token_hash' => hash('sha256', $registration->qr_token),
    ]);
    $ticketEmail = $registration->ticketEmails()->create([
        'event_id' => $event->id,
        'ticket_version' => $registration->ticket_version,
        'email_type' => 'confirmation',
        'recipient_email' => $registration->email,
        'subject' => 'Your registration is confirmed',
    ]);

    expect($ticketEvent)->toBeInstanceOf(RegistrationTicketEvent::class)
        ->and($ticketEmail)->toBeInstanceOf(RegistrationTicketEmail::class)
        ->and($registration->fresh()->ticketEvents)->toHaveCount(1)
        ->and($registration->fresh()->ticketEmails)->toHaveCount(1)
        ->and($ticketEvent->event->is($event))->toBeTrue()
        ->and($ticketEmail->registration->is($registration))->toBeTrue();

    $this->assertDatabaseHas('registration_ticket_events', [
        'registration_id' => $registration->id,
        'event_id' => $event->id,
        'action' => 'generated',
    ]);
    $this->assertDatabaseHas('registration_ticket_emails', [
        'registration_id' => $registration->id,
        'event_id' => $event->id,
        'email_type' => 'confirmation',
        'status' => 'pending',
    ]);
});
