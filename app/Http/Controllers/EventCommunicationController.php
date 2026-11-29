<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\User;
use App\Services\AttendeeNotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventCommunicationController extends Controller
{
    public function index(Request $request, Event $event): Response
    {
        $this->ensureEventIsManageable($request, $event);

        return Inertia::render('events/notifications', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'recipientCount' => $event->registrations()
                ->whereIn('status', ['confirmed', 'pending', 'waitlisted'])
                ->count(),
        ]);
    }

    public function sendAnnouncement(
        Request $request,
        Event $event,
        AttendeeNotificationService $notifications,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $data = $request->validate([
            'subject' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:5000'],
        ]);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $sentCount = $notifications->sendToEvent(
            $event,
            'event_announcement',
            [
                'announcement_subject' => trim($data['subject']),
                'announcement_message' => trim($data['message']),
            ],
            $actor->id,
        );

        return back()->with(
            'success',
            $sentCount === 0
                ? 'No active registrations were found; no email was sent.'
                : "Announcement emailed to {$sentCount} registrants.",
        );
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
