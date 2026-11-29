<?php

namespace App\Http\Controllers;

use App\Models\AttendeeCommunication;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Notifications\AttendeeMessageNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;

class AttendeeCommunicationController extends Controller
{
    public function store(
        Request $request,
        Event $event,
        Registration $registration,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($registration->event_id === $event->id, 404);

        $request->validate([
            'subject' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:5000'],
        ]);

        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $subject = $request->string('subject')->trim()->toString();
        $message = $request->string('message')->trim()->toString();
        $notification = new AttendeeMessageNotification(
            $registration->name,
            $event->title,
            $subject,
            $message,
        );

        Notification::route('mail', $registration->email)->notify($notification);

        AttendeeCommunication::query()->create([
            'registration_id' => $registration->id,
            'sent_by_user_id' => $actor->id,
            'recipient_email' => $registration->email,
            'kind' => 'organizer_message',
            'subject' => $subject,
            'body' => $message,
            'sent_at' => now(),
        ]);

        return back()->with('success', 'Email sent and added to communication history.');
    }

    private function ensureEventIsManageable(Request $request, Event $event): void
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User
                && ($user->isPlatformAdmin() || $event->organization_id === $user->organization_id),
            404,
        );
    }
}
