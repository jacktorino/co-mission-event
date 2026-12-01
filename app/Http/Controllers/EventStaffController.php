<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Organization;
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

    public function permissions(Request $request, Event $event, User $user): RedirectResponse
    {
        abort_unless(
            $user->organization_id === $event->organization_id,
            404,
        );

        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', Rule::in(Organization::EVENT_PERMISSIONS)],
        ]);

        abort_unless($event->users()->whereKey($user->id)->exists(), 404);

        $event->users()->updateExistingPivot($user->id, [
            'permissions' => json_encode(
                array_values(array_unique(array_intersect(
                    $data['permissions'],
                    Organization::EVENT_PERMISSIONS,
                ))),
                JSON_THROW_ON_ERROR,
            ),
        ]);

        return back()->with('success', 'Event permissions updated.');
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

        if ($event->organizer_id !== $user->id) {
            $event->planTasks()
                ->where('assigned_user_id', $user->id)
                ->update(['assigned_user_id' => null]);
            $event->planRoles()
                ->where('user_id', $user->id)
                ->update(['user_id' => null]);
        }
        $event->users()->detach($user);

        return back()->with('success', 'Event access removed.');
    }
}
