<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RegistrationStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $attendeeName,
        public string $eventTitle,
        public string $status,
        public string $manageUrl,
        private readonly ?string $subjectOverride = null,
        private readonly ?string $messageOverride = null,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject($this->subjectLine())
            ->greeting("Hello {$this->attendeeName},");

        foreach (explode("\n", $this->statusMessage()) as $line) {
            $mail->line($line);
        }

        return $mail
            ->line("Event: {$this->eventTitle}")
            ->action('View registration', $this->manageUrl);
    }

    public function subjectLine(): string
    {
        return $this->subjectOverride ?? "Registration update for {$this->eventTitle}";
    }

    public function statusMessage(): string
    {
        return $this->messageOverride ?? match ($this->status) {
            'confirmed' => 'Your place is confirmed.',
            'pending' => 'Your registration is awaiting organizer approval or payment verification.',
            'waitlisted' => 'The event is full. You have been added to the waitlist.',
            'cancelled' => 'Your registration has been cancelled.',
            'rejected' => 'Your registration was not approved.',
            default => 'Your registration status has changed.',
        };
    }
}
