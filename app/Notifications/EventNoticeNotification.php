<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class EventNoticeNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $attendeeName,
        public string $eventTitle,
        public string $subject,
        public string $message,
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
            ->subject($this->subject)
            ->greeting("Hello {$this->attendeeName},");

        foreach (explode("\n", $this->message) as $line) {
            $mail->line($line);
        }

        return $mail;
    }
}
