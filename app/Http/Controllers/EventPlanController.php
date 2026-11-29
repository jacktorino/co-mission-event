<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventPlanRole;
use App\Models\EventPlanTask;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventPlanController extends Controller
{
    public function index(Request $request, Event $event): Response
    {
        $tasks = $event->planTasks()
            ->with('assignee:id,name,email')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (EventPlanTask $task): array => [
                'id' => $task->id,
                'title' => $task->title,
                'is_completed' => $task->is_completed,
                'assigned_user_id' => $task->assigned_user_id,
                'assignee' => $task->assignee === null ? null : [
                    'id' => $task->assignee->id,
                    'name' => $task->assignee->name,
                ],
            ])
            ->all();
        $roles = $event->planRoles()
            ->with('assignee:id,name,email')
            ->orderBy('title')
            ->get()
            ->map(fn (EventPlanRole $role): array => [
                'id' => $role->id,
                'title' => $role->title,
                'user_id' => $role->user_id,
                'assignee' => $role->assignee === null ? null : [
                    'id' => $role->assignee->id,
                    'name' => $role->assignee->name,
                ],
            ])
            ->all();
        $staff = $event->assignableStaff()
            ->orderBy('name')
            ->get(['id', 'name', 'email'])
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ])
            ->all();

        return Inertia::render('events/plan', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'tasks' => $tasks,
            'roles' => $roles,
            'staff' => $staff,
        ]);
    }
}
