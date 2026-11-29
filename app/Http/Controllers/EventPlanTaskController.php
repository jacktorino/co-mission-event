<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventPlanTask;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EventPlanTaskController extends Controller
{
    public function store(Request $request, Event $event): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'assigned_user_id' => [
                'nullable',
                'integer',
                Rule::in($event->assignableStaffIds()),
            ],
        ]);

        $event->planTasks()->create([
            'title' => $validated['title'],
            'assigned_user_id' => $validated['assigned_user_id'] ?? null,
            'sort_order' => (int) $event->planTasks()->max('sort_order') + 1,
        ]);

        return back()->with('success', 'Checklist task added.');
    }

    public function update(
        Request $request,
        Event $event,
        EventPlanTask $task,
    ): RedirectResponse {
        $task = $event->planTasks()->findOrFail($task->id);
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'is_completed' => ['sometimes', 'boolean'],
            'assigned_user_id' => [
                'sometimes',
                'nullable',
                'integer',
                Rule::in($event->assignableStaffIds()),
            ],
        ]);

        $task->update($validated);

        return back()->with('success', 'Checklist task updated.');
    }

    public function destroy(Event $event, EventPlanTask $task): RedirectResponse
    {
        $event->planTasks()->findOrFail($task->id)->delete();

        return back()->with('success', 'Checklist task removed.');
    }
}
