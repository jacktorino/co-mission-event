<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\User;
use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * @return array{
     *     id: int,
     *     title: string,
     *     status: string,
     *     can_edit: bool,
     *     can_manage_registrations: bool,
     *     can_manage_attendees: bool,
     *     can_manage_schedule: bool,
     *     can_manage_tickets: bool,
     *     can_check_in: bool
     * }
     */
    protected function eventManagementNavigation(Request $request, Event $event): array
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return [
            'id' => $event->id,
            'title' => $event->title,
            'status' => $event->status,
            'can_edit' => $user->canManageEvent($event, 'manage_event_features'),
            'can_manage_registrations' => $user->canManageEvent($event, 'manage_registrations'),
            'can_manage_attendees' => $user->canManageEvent($event, 'manage_attendees'),
            'can_manage_schedule' => $user->canManageEvent($event, 'manage_schedule'),
            'can_manage_tickets' => $user->canManageEvent($event, 'manage_tickets'),
            'can_check_in' => $user->canManageEvent($event, 'manage_checkins'),
        ];
    }

    /**
     * @return array{public_url: string|null, public_qr_code_url: string|null}
     */
    protected function eventPublicShareDetails(Event $event): array
    {
        if ($event->status !== 'published' || $event->visibility !== 'public') {
            return [
                'public_url' => null,
                'public_qr_code_url' => null,
            ];
        }

        $publicUrl = route('events.show', ['event' => $event->slug]);

        return [
            'public_url' => $publicUrl,
            'public_qr_code_url' => route('events.qr', ['event' => $event->slug]),
        ];
    }
}
