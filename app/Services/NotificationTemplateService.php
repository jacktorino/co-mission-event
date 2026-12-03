<?php

namespace App\Services;

use App\Models\Organization;
use InvalidArgumentException;

class NotificationTemplateService
{
    public const VARIABLES = [
        'attendee_name',
        'event_title',
        'event_starts_at',
        'event_date',
        'event_time',
        'event_venue',
        'registration_number',
        'event_url',
        'status_message',
        'manage_url',
        'ticket_name',
        'order_number',
        'announcement_subject',
        'announcement_message',
        'schedule_changes',
    ];

    /**
     * @var array<string, array{label: string, description: string, subject: string, body: string}>
     */
    private const DEFAULTS = [
        'registration_confirmation' => [
            'label' => 'Registration confirmation',
            'description' => 'Sent when an attendee is confirmed.',
            'subject' => 'Registration update for {event_title}',
            'body' => '{status_message}',
        ],
        'registration_update' => [
            'label' => 'Registration update',
            'description' => 'Sent for pending, waitlisted, or rejected registrations.',
            'subject' => 'Registration update for {event_title}',
            'body' => '{status_message}',
        ],
        'cancellation' => [
            'label' => 'Cancellation notice',
            'description' => 'Sent when an attendee registration is cancelled.',
            'subject' => 'Registration update for {event_title}',
            'body' => '{status_message}',
        ],
        'ticket_confirmation' => [
            'label' => 'Ticket confirmation',
            'description' => 'Sent when an attendee is confirmed and their QR ticket is ready.',
            'subject' => 'Ticket confirmed: {event_title}',
            'body' => 'Your {ticket_name} ticket is confirmed. Registration: {registration_number}.'."\n".'Event: {event_title} on {event_date} at {event_time}.'."\n".'Venue: {event_venue}.'."\n".'{manage_url}',
        ],
        'payment_verified' => [
            'label' => 'Payment verified',
            'description' => 'Sent when a manual ticket payment is approved while registration approval is still pending.',
            'subject' => 'Payment approved: {event_title}',
            'body' => 'Your payment for the {ticket_name} ticket has been approved. Order: {order_number}.',
        ],
        'event_reminder' => [
            'label' => 'Event reminder',
            'description' => 'Sent once during the 24 hours before the event.',
            'subject' => 'Reminder: {event_title} is coming up',
            'body' => 'This is a reminder that {event_title} begins at {event_starts_at}.'."\n".'{event_url}',
        ],
        'event_announcement' => [
            'label' => 'Event announcement',
            'description' => 'Sent to active registrants by an event organizer.',
            'subject' => 'Announcement: {announcement_subject} - {event_title}',
            'body' => '{announcement_message}'."\n\n".'Event: {event_title}'."\n".'{event_url}',
        ],
        'schedule_change' => [
            'label' => 'Schedule change',
            'description' => 'Sent when event times or agenda sessions change.',
            'subject' => 'Schedule update for {event_title}',
            'body' => 'The schedule for {event_title} has changed:'."\n".'{schedule_changes}'."\n".'{event_url}',
        ],
    ];

    /**
     * @return array<string, array{label: string, description: string, subject: string, body: string}>
     */
    public function defaults(): array
    {
        return self::DEFAULTS;
    }

    /**
     * @return array{subject: string, body: string}
     */
    public function forOrganization(Organization $organization, string $type): array
    {
        $default = self::DEFAULTS[$type] ?? null;

        if ($default === null) {
            throw new InvalidArgumentException("Unknown notification template type [{$type}].");
        }

        $saved = $organization->notificationTemplates()
            ->where('type', $type)
            ->first();

        return [
            'subject' => $saved === null ? $default['subject'] : $saved->subject,
            'body' => $saved === null ? $default['body'] : $saved->body,
        ];
    }

    /**
     * @param  array{subject: string, body: string}  $template
     * @param  array<string, scalar|null>  $variables
     * @return array{subject: string, body: string}
     */
    public function render(array $template, array $variables): array
    {
        $replacements = [];

        foreach ($variables as $key => $value) {
            $replacements['{'.$key.'}'] = (string) ($value ?? '');
        }

        $subject = strtr($template['subject'], $replacements);

        return [
            'subject' => mb_substr(trim((string) preg_replace('/[\r\n]+/', ' ', $subject)), 0, 320),
            'body' => strtr($template['body'], $replacements),
        ];
    }

    /**
     * @param  array{subject: string, body: string}  $template
     */
    public function save(Organization $organization, string $type, array $template): void
    {
        if (! isset(self::DEFAULTS[$type])) {
            throw new InvalidArgumentException("Unknown notification template type [{$type}].");
        }

        $organization->notificationTemplates()->updateOrCreate(
            ['type' => $type],
            $template,
        );
    }
}
