<?php

namespace App\Services;

use App\Models\AttendeeCommunication;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\TicketOrder;
use App\Notifications\EventNoticeNotification;
use App\Notifications\RegistrationStatusNotification;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Notification;
use InvalidArgumentException;

class AttendeeNotificationService
{
    /**
     * @var array<int, string>
     */
    private const ACTIVE_STATUSES = ['confirmed', 'pending', 'waitlisted'];

    public function __construct(
        private readonly NotificationTemplateService $templates,
    ) {}

    public function sendRegistrationStatus(
        Registration $registration,
        Event $event,
        string $status,
        string $token,
    ): void {
        $type = match ($status) {
            'confirmed' => 'registration_confirmation',
            'cancelled' => 'cancellation',
            default => 'registration_update',
        };
        $organization = $this->organizationFor($event);
        $template = $this->templates->forOrganization($organization, $type);
        $defaultNotification = new RegistrationStatusNotification(
            $registration->name,
            $event->title,
            $status,
            route('registrations.show', [
                'registration' => $registration->id,
                'token' => $token,
            ]),
        );
        $rendered = $this->templates->render($template, [
            'attendee_name' => $registration->name,
            'event_title' => $event->title,
            'event_starts_at' => $event->starts_at
                ->copy()
                ->setTimezone($event->timezone)
                ->format('F j, Y g:i A T'),
            'event_url' => $this->eventUrl($event),
            'manage_url' => route('registrations.show', [
                'registration' => $registration->id,
                'token' => $token,
            ]),
            'status_message' => $defaultNotification->statusMessage(),
        ]);
        $notification = new RegistrationStatusNotification(
            $registration->name,
            $event->title,
            $status,
            route('registrations.show', [
                'registration' => $registration->id,
                'token' => $token,
            ]),
            $rendered['subject'],
            $rendered['body'],
        );

        Notification::route('mail', $registration->email)->notify($notification);

        $this->recordCommunication(
            $registration,
            'registration_status',
            $rendered['subject'],
            $rendered['body'],
        );
    }

    /**
     * @param  array<string, scalar|null>  $variables
     */
    public function sendToRegistration(
        Event $event,
        Registration $registration,
        string $type,
        array $variables = [],
        ?int $sentByUserId = null,
    ): void {
        $organization = $this->organizationFor($event);
        $template = $this->templates->forOrganization($organization, $type);
        $rendered = $this->templates->render(
            $template,
            $this->variablesFor($event, $registration, $variables),
        );

        Notification::route('mail', $registration->email)->notify(
            new EventNoticeNotification(
                $registration->name,
                $event->title,
                $rendered['subject'],
                $rendered['body'],
            ),
        );

        $this->recordCommunication(
            $registration,
            $type,
            $rendered['subject'],
            $rendered['body'],
            $sentByUserId,
        );
    }

    /**
     * @param  array<string, scalar|null>  $variables
     * @param  array<int, string>|null  $statuses
     */
    public function sendToEvent(
        Event $event,
        string $type,
        array $variables = [],
        ?int $sentByUserId = null,
        ?array $statuses = null,
    ): int {
        $template = $this->templates->forOrganization(
            $this->organizationFor($event),
            $type,
        );
        $sentCount = 0;

        $event->registrations()
            ->whereIn('status', $statuses ?? self::ACTIVE_STATUSES)
            ->orderBy('id')
            ->chunkById(100, function (Collection $registrations) use (
                $event,
                $type,
                $variables,
                $sentByUserId,
                $template,
                &$sentCount,
            ): void {
                foreach ($registrations as $registration) {
                    $rendered = $this->templates->render(
                        $template,
                        $this->variablesFor($event, $registration, $variables),
                    );

                    Notification::route('mail', $registration->email)->notify(
                        new EventNoticeNotification(
                            $registration->name,
                            $event->title,
                            $rendered['subject'],
                            $rendered['body'],
                        ),
                    );

                    $this->recordCommunication(
                        $registration,
                        $type,
                        $rendered['subject'],
                        $rendered['body'],
                        $sentByUserId,
                    );
                    $sentCount++;
                }
            });

        return $sentCount;
    }

    public function sendTicketConfirmation(
        Event $event,
        Registration $registration,
        string $token,
    ): void {
        $order = $registration->ticketOrders()
            ->where('status', 'paid')
            ->latest('id')
            ->first();

        if ($order === null || $registration->status !== 'confirmed') {
            return;
        }

        $this->sendToRegistration($event, $registration, 'ticket_confirmation', [
            'ticket_name' => $order->ticket_name,
            'order_number' => $order->order_number,
            'manage_url' => route('registrations.show', [
                'registration' => $registration->id,
                'token' => $token,
            ]),
        ]);
    }

    public function sendPaymentVerified(
        Event $event,
        Registration $registration,
        TicketOrder $order,
    ): void {
        $this->sendToRegistration($event, $registration, 'payment_verified', [
            'ticket_name' => $order->ticket_name,
            'order_number' => $order->order_number,
        ]);
    }

    /**
     * @param  array<string, scalar|null>  $variables
     * @return array<string, scalar|null>
     */
    private function variablesFor(
        Event $event,
        Registration $registration,
        array $variables,
    ): array {
        return array_merge([
            'attendee_name' => $registration->name,
            'event_title' => $event->title,
            'event_starts_at' => $event->starts_at
                ->copy()
                ->setTimezone($event->timezone)
                ->format('F j, Y g:i A T'),
            'event_url' => $this->eventUrl($event),
        ], $variables);
    }

    private function eventUrl(Event $event): string
    {
        return $event->status === 'published' && $event->visibility === 'public'
            ? route('events.show', $event->slug)
            : '';
    }

    private function organizationFor(Event $event): Organization
    {
        if ($event->organization_id === null) {
            throw new InvalidArgumentException('Cannot send notifications for an event without an organization.');
        }

        return Organization::query()->findOrFail($event->organization_id);
    }

    private function recordCommunication(
        Registration $registration,
        string $type,
        string $subject,
        string $body,
        ?int $sentByUserId = null,
    ): void {
        AttendeeCommunication::query()->create([
            'registration_id' => $registration->id,
            'sent_by_user_id' => $sentByUserId,
            'recipient_email' => $registration->email,
            'kind' => $type,
            'subject' => $subject,
            'body' => $body,
            'sent_at' => now(),
        ]);
    }
}
