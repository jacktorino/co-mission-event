<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OrganizationInvitationNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $organizationName,
        public string $invitationUrl,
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
        return (new MailMessage)
            ->subject("You're invited to join {$this->organizationName}")
            ->greeting('You have an organization invitation')
            ->line("You have been invited to join {$this->organizationName}.")
            ->action('Accept invitation', $this->invitationUrl)
            ->line('This invitation expires in seven days. Sign in or register with this email address to accept it.');
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'organization' => $this->organizationName,
            'invitation_url' => $this->invitationUrl,
        ];
    }
}
