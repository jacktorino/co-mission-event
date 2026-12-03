<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RegistrationTicketNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $attendeeName,
        public string $subject,
        public string $message,
        public string $qrSvg,
        public string $eventTitle,
        public string $eventDate,
        public string $eventTime,
        public string $eventVenue,
        public string $registrationNumber,
        public string $manageUrl,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject($this->subject)
            ->greeting("Hello {$this->attendeeName},")
            ->line($this->message)
            ->line("Event: {$this->eventTitle}")
            ->line("Date: {$this->eventDate}")
            ->line("Time: {$this->eventTime}")
            ->line("Venue: {$this->eventVenue}")
            ->line("Registration: {$this->registrationNumber}")
            ->action('View your ticket', $this->manageUrl);

        return $mail->attachData($this->qrSvg, 'event-ticket.svg', [
            'mime' => 'image/svg+xml',
        ]);
    }
}
