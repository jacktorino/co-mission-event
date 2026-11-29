<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EventStaffController extends Controller
{
    public function update(Request $request, Event $event, User $user): RedirectResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin()
                ? $user->organization_id === $event->organization_id
                : $user->organization_id === $request->user()->organization_id
                    && $event->organization_id === $request->user()->organization_id,
            404,
        );

        $data = $request->validate([
            'role' => ['required', Rule::in(['organizer', 'staff'])],
        ]);

        $event->users()->syncWithoutDetaching([
            $user->id => ['role' => $data['role']],
        ]);

        return back()->with('success', 'Event access updated.');
    }

    public function destroy(Request $request, Event $event, User $user): RedirectResponse
    {
        abort_unless(
            $request->user()->isPlatformAdmin()
                ? $user->organization_id === $event->organization_id
                : $user->organization_id === $request->user()->organization_id
                    && $event->organization_id === $request->user()->organization_id,
            404,
        );

        $event->users()->detach($user);

        return back()->with('success', 'Event access removed.');
    }
}
