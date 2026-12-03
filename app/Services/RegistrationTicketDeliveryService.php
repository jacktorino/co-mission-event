<?php

namespace App\Services;

use App\Models\AttendeeCommunication;
use App\Models\Event;
use App\Models\Registration;
use App\Models\RegistrationTicketEmail;
use App\Models\TicketOrder;
use App\Notifications\RegistrationTicketNotification;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;

class RegistrationTicketDeliveryService
{
    public function __construct(
        private readonly NotificationTemplateService $templates,
    ) {}

    public function sendConfirmation(
        Event $event,
        Registration $registration,
        string $token,
    ): ?RegistrationTicketEmail {
        $order = $this->paidOrderIfRequired($event, $registration);

        if ($registration->status !== 'confirmed' || $registration->ticket_status !== 'active') {
            return null;
        }

        if ($this->requiresPaidTicket($event) && $order === null) {
            return null;
        }

        $delivery = DB::transaction(function () use ($event, $registration): ?RegistrationTicketEmail {
            $lockedRegistration = $event->registrations()
                ->lockForUpdate()
                ->findOrFail($registration->id);
            $email = $lockedRegistration->ticketEmails()
                ->where('email_type', 'confirmation')
                ->where('ticket_version', $lockedRegistration->ticket_version)
                ->lockForUpdate()
                ->first();

            if ($email?->status === 'sent') {
                return null;
            }

            return $email ?? $lockedRegistration->ticketEmails()->create([
                'event_id' => $event->id,
                'ticket_version' => $lockedRegistration->ticket_version,
                'email_type' => 'confirmation',
                'recipient_email' => $lockedRegistration->email,
                'subject' => '',
                'status' => 'pending',
            ]);
        });

        if ($delivery === null) {
            return $registration->ticketEmails()
                ->where('email_type', 'confirmation')
                ->where('ticket_version', $registration->ticket_version)
                ->first();
        }

        $delivery->increment('attempt_count');
        $delivery->forceFill([
            'status' => 'pending',
            'last_attempt_at' => now(),
            'error_message' => null,
        ])->save();

        try {
            $rendered = $this->renderTemplate($event, $registration, $token, $order);
            $notification = new RegistrationTicketNotification(
                attendeeName: $registration->name,
                subject: $rendered['subject'],
                message: $rendered['body'],
                qrSvg: $this->qrSvg($registration->qr_token),
                eventTitle: $event->title,
                eventDate: $event->starts_at->copy()->setTimezone($event->timezone)->format('F j, Y'),
                eventTime: $event->starts_at->copy()->setTimezone($event->timezone)->format('g:i A T'),
                eventVenue: $event->venue ?: 'Venue to be announced',
                registrationNumber: 'REG-'.$registration->id,
                manageUrl: $this->manageUrl($event, $registration, $token),
            );

            Notification::route('mail', $registration->email)->notify($notification);

            $delivery->forceFill([
                'subject' => $rendered['subject'],
                'status' => 'sent',
                'sent_at' => now(),
                'transport_accepted_at' => now(),
            ])->save();

            AttendeeCommunication::query()->create([
                'registration_id' => $registration->id,
                'recipient_email' => $registration->email,
                'kind' => 'ticket_confirmation',
                'subject' => $rendered['subject'],
                'body' => $rendered['body'],
                'sent_at' => now(),
            ]);
        } catch (\Throwable $exception) {
            $delivery->forceFill([
                'status' => 'failed',
                'error_message' => $exception->getMessage(),
            ])->save();
            Log::error('Registration ticket email delivery failed.', [
                'registration_id' => $registration->id,
                'event_id' => $event->id,
                'ticket_email_id' => $delivery->id,
                'exception' => $exception,
            ]);
        }

        return $delivery->fresh();
    }

    public function retry(
        Event $event,
        Registration $registration,
        string $token,
    ): ?RegistrationTicketEmail {
        return $this->sendConfirmation($event, $registration, $token);
    }

    public function resendConfirmation(
        Event $event,
        Registration $registration,
    ): ?RegistrationTicketEmail {
        if ($registration->status !== 'confirmed' || $registration->ticket_status !== 'active') {
            return null;
        }

        if ($this->requiresPaidTicket($event) && $this->paidOrderIfRequired($event, $registration) === null) {
            return null;
        }

        $registration->ticketEmails()
            ->where('email_type', 'confirmation')
            ->where('ticket_version', $registration->ticket_version)
            ->update(['status' => 'failed']);

        return $this->sendConfirmation($event, $registration, '');
    }

    private function requiresPaidTicket(Event $event): bool
    {
        return $event->ticketTypes()
            ->where('is_active', true)
            ->where('price_cents', '>', 0)
            ->exists();
    }

    private function paidOrderIfRequired(Event $event, Registration $registration): ?TicketOrder
    {
        if (! $this->requiresPaidTicket($event)) {
            return $registration->ticketOrders()->latest('id')->first();
        }

        return $registration->ticketOrders()
            ->where('status', 'paid')
            ->latest('id')
            ->first();
    }

    /**
     * @return array{subject: string, body: string}
     */
    private function renderTemplate(
        Event $event,
        Registration $registration,
        string $token,
        ?TicketOrder $order,
    ): array {
        $template = $this->templates->forOrganization(
            $event->organization()->firstOrFail(),
            'ticket_confirmation',
        );
        $startsAt = $event->starts_at->copy()->setTimezone($event->timezone);

        return $this->templates->render($template, [
            'attendee_name' => $registration->name,
            'event_title' => $event->title,
            'event_starts_at' => $startsAt->format('F j, Y g:i A T'),
            'event_date' => $startsAt->format('F j, Y'),
            'event_time' => $startsAt->format('g:i A T'),
            'event_venue' => $event->venue ?: 'Venue to be announced',
            'registration_number' => 'REG-'.$registration->id,
            'event_url' => $event->status === 'published' && $event->visibility === 'public'
                ? route('events.show', $event->slug)
                : '',
            'manage_url' => $this->manageUrl($event, $registration, $token),
            'ticket_name' => $order?->ticket_name ?: 'General admission',
            'order_number' => $order?->order_number ?: 'Not applicable',
        ]);
    }

    private function qrSvg(string $token): string
    {
        $renderer = new ImageRenderer(new RendererStyle(320, 4), new SvgImageBackEnd);
        $svg = (new Writer($renderer))->writeString($token);
        $svgStart = strpos($svg, '<svg');

        return $svgStart === false ? trim($svg) : substr($svg, $svgStart);
    }

    private function manageUrl(Event $event, Registration $registration, string $token): string
    {
        if ($token === '') {
            return $event->status === 'published' && $event->visibility === 'public'
                ? route('events.show', $event->slug)
                : 'Please contact the event organizer for your private ticket link.';
        }

        return route('registrations.show', [
            'registration' => $registration->id,
            'token' => $token,
        ]);
    }
}
