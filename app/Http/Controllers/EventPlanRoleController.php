<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventPlanRole;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EventPlanRoleController extends Controller
{
    public function store(Request $request, Event $event): RedirectResponse
    {
        $validated = $request->validate([
            'title' => [
                'required',
                'string',
                'max:100',
                Rule::unique('event_plan_roles', 'title')
                    ->where('event_id', $event->id),
            ],
            'user_id' => [
                'nullable',
                'integer',
                Rule::in($event->assignableStaffIds()),
            ],
        ]);

        $event->planRoles()->create([
            'title' => $validated['title'],
            'user_id' => $validated['user_id'] ?? null,
        ]);

        return back()->with('success', 'Event role added.');
    }

    public function update(
        Request $request,
        Event $event,
        EventPlanRole $role,
    ): RedirectResponse {
        $role = $event->planRoles()->findOrFail($role->id);
        $validated = $request->validate([
            'title' => [
                'sometimes',
                'required',
                'string',
                'max:100',
                Rule::unique('event_plan_roles', 'title')
                    ->where('event_id', $event->id)
                    ->ignore($role->id),
            ],
            'user_id' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::in($event->assignableStaffIds()),
            ],
        ]);

        $role->update($validated);

        return back()->with('success', 'Event role updated.');
    }

    public function destroy(Event $event, EventPlanRole $role): RedirectResponse
    {
        $event->planRoles()->findOrFail($role->id)->delete();

        return back()->with('success', 'Event role removed.');
    }
}
