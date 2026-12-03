import { Head, router, useForm } from '@inertiajs/react';
import { ListChecks, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
    destroy as destroyPlanRole,
    store as storePlanRole,
    update as updatePlanRole,
} from '@/actions/App/Http/Controllers/EventPlanRoleController';
import {
    destroy as destroyPlanTask,
    store as storePlanTask,
    update as updatePlanTask,
} from '@/actions/App/Http/Controllers/EventPlanTaskController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const COMMON_TASK_SUGGESTIONS = [
    'Confirm event date and venue',
    'Finalize the event schedule',
    'Set up registration and tickets',
    'Prepare event announcements',
    'Arrange equipment and supplies',
    'Plan attendee check-in',
    'Send an attendee follow-up',
];
const COMMON_ROLE_SUGGESTIONS = [
    'Event lead',
    'Registration coordinator',
    'Venue coordinator',
    'Speaker coordinator',
    'Technical support lead',
    'Communications coordinator',
];

type EventPlanStaff = {
    id: number;
    name: string;
    email: string;
};

type EventPlanTask = {
    id: number;
    title: string;
    is_completed: boolean;
    assigned_user_id: number | null;
    assignee: Pick<EventPlanStaff, 'id' | 'name'> | null;
};

type EventPlanRole = {
    id: number;
    title: string;
    user_id: number | null;
    assignee: Pick<EventPlanStaff, 'id' | 'name'> | null;
};

export default function EventPlan({
    event,
    tasks,
    roles,
    staff,
}: {
    event: { id: number; title: string };
    tasks: EventPlanTask[];
    roles: EventPlanRole[];
    staff: EventPlanStaff[];
}) {
    const taskForm = useForm({
        title: '',
        assigned_user_id: '',
    });
    const roleForm = useForm({
        title: '',
        user_id: '',
    });
    const [addingSuggestedTask, setAddingSuggestedTask] = useState(false);
    const [addingSuggestedRole, setAddingSuggestedRole] = useState(false);
    const [suggestionError, setSuggestionError] = useState<string | null>(null);
    const completedTasks = tasks.filter((task) => task.is_completed).length;
    const existingTaskTitles = new Set(
        tasks.map((task) => task.title.trim().toLowerCase()),
    );
    const availableTaskSuggestions = COMMON_TASK_SUGGESTIONS.filter(
        (title) => !existingTaskTitles.has(title.toLowerCase()),
    );

    function addSuggestedTask(title: string): void {
        setSuggestionError(null);
        setAddingSuggestedTask(true);
        router.post(
            storePlanTask.url({ event: event.id }),
            { title },
            {
                preserveScroll: true,
                onError: (errors) => {
                    setSuggestionError(
                        errors.title ??
                            'Could not add the suggested task. Please try again.',
                    );
                },
                onFinish: () => setAddingSuggestedTask(false),
            },
        );
    }

    function addSuggestedRole(title: string): void {
        setAddingSuggestedRole(true);
        router.post(storePlanRole.url({ event: event.id }), { title }, {
            preserveScroll: true,
            onFinish: () => setAddingSuggestedRole(false),
        });
    }

    function updateTask(
        task: EventPlanTask,
        changes: Partial<
            Pick<EventPlanTask, 'title' | 'is_completed' | 'assigned_user_id'>
        >,
    ): void {
        router.patch(
            updatePlanTask.url({ event: event.id, task: task.id }),
            changes,
            { preserveScroll: true },
        );
    }

    function updateRole(
        role: EventPlanRole,
        changes: Partial<Pick<EventPlanRole, 'title' | 'user_id'>>,
    ): void {
        router.patch(
            updatePlanRole.url({ event: event.id, role: role.id }),
            changes,
            { preserveScroll: true },
        );
    }

    return (
        <>
            <Head title={`Event Plan - ${event.title}`} />
            <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">
                            Event Plan
                        </h1>
                        <p className="mt-1 text-muted-foreground">
                            Plan tasks and assign your event team for{' '}
                            {event.title}.
                        </p>
                    </div>
                    <div className="rounded-lg border px-4 py-2 text-sm">
                        <span className="font-semibold">{completedTasks}</span>{' '}
                        of {tasks.length} tasks complete
                    </div>
                </header>

                <section
                    aria-labelledby="checklist-heading"
                    className="space-y-5 rounded-xl border bg-card p-5"
                >
                    <div className="flex items-start gap-3">
                        <ListChecks className="mt-0.5 size-5 text-primary" />
                        <div>
                            <h2
                                id="checklist-heading"
                                className="font-semibold"
                            >
                                Planning checklist
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Add tasks, track completion, and assign each
                                task to an event team member.
                            </p>
                        </div>
                    </div>

                    <form
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.65fr)_auto] sm:items-end"
                        onSubmit={(submitEvent) => {
                            submitEvent.preventDefault();
                            taskForm.post(
                                storePlanTask.url({ event: event.id }),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => taskForm.reset(),
                                },
                            );
                        }}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="plan-task-title">New task</Label>
                            <Input
                                id="plan-task-title"
                                list="plan-task-suggestions"
                                value={taskForm.data.title}
                                maxLength={255}
                                onChange={(change) =>
                                    taskForm.setData(
                                        'title',
                                        change.target.value,
                                    )
                                }
                                placeholder="e.g. Confirm event venue"
                                required
                            />
                            <datalist id="plan-task-suggestions">
                                {COMMON_TASK_SUGGESTIONS.map((title) => (
                                    <option key={title} value={title} />
                                ))}
                            </datalist>
                            {taskForm.errors.title && (
                                <p className="text-sm text-destructive">
                                    {taskForm.errors.title}
                                </p>
                            )}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="new-task-assignee">Assign to</Label>
                            <Select
                                value={
                                    taskForm.data.assigned_user_id ||
                                    'unassigned'
                                }
                                onValueChange={(value) =>
                                    taskForm.setData(
                                        'assigned_user_id',
                                        value === 'unassigned' ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="new-task-assignee"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="unassigned">
                                        Unassigned
                                    </SelectItem>
                                    {staff.map((member) => (
                                        <SelectItem
                                            key={member.id}
                                            value={member.id.toString()}
                                        >
                                            {member.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {taskForm.errors.assigned_user_id && (
                                <p className="text-sm text-destructive">
                                    {taskForm.errors.assigned_user_id}
                                </p>
                            )}
                        </div>
                        <Button type="submit" disabled={taskForm.processing}>
                            <Plus className="size-4" />
                            Add task
                        </Button>
                    </form>

                    {availableTaskSuggestions.length > 0 && (
                        <div className="space-y-2">
                            <div>
                                <p className="text-sm font-medium">
                                    Common task suggestions
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Select one to add it directly to your
                                    checklist.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {availableTaskSuggestions.map((title) => (
                                    <Button
                                        key={title}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={addingSuggestedTask}
                                        onClick={() => addSuggestedTask(title)}
                                    >
                                        <Plus className="size-4" />
                                        {title}
                                    </Button>
                                ))}
                            </div>
                            {suggestionError && (
                                <p
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {suggestionError}
                                </p>
                            )}
                        </div>
                    )}

                    {tasks.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            No checklist tasks yet. Add a task to start planning
                            this event.
                        </p>
                    ) : (
                        <ul className="divide-y rounded-lg border">
                            {tasks.map((task) => (
                                <li
                                    key={task.id}
                                    className="flex flex-wrap items-center gap-3 p-3"
                                >
                                    <input
                                        type="checkbox"
                                        checked={task.is_completed}
                                        aria-label={`Mark ${task.title} as ${task.is_completed ? 'incomplete' : 'complete'}`}
                                        onChange={(change) =>
                                            updateTask(task, {
                                                is_completed:
                                                    change.target.checked,
                                            })
                                        }
                                        className="size-4 accent-primary"
                                    />
                                    <span
                                        className={`min-w-0 flex-1 text-sm ${task.is_completed ? 'text-muted-foreground line-through' : 'font-medium'}`}
                                    >
                                        {task.title}
                                    </span>
                                    <Select
                                        value={
                                            task.assigned_user_id?.toString() ??
                                            'unassigned'
                                        }
                                        onValueChange={(value) =>
                                            updateTask(task, {
                                                assigned_user_id:
                                                    value === 'unassigned'
                                                        ? null
                                                        : Number(value),
                                            })
                                        }
                                    >
                                        <SelectTrigger
                                            aria-label={`Assign ${task.title}`}
                                            className="w-full sm:w-52"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="unassigned">
                                                Unassigned
                                            </SelectItem>
                                            {staff.map((member) => (
                                                <SelectItem
                                                    key={member.id}
                                                    value={member.id.toString()}
                                                >
                                                    {member.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove ${task.title}`}
                                        onClick={() =>
                                            router.delete(
                                                destroyPlanTask.url({
                                                    event: event.id,
                                                    task: task.id,
                                                }),
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section
                    aria-labelledby="roles-heading"
                    className="space-y-5 rounded-xl border bg-card p-5"
                >
                    <div>
                        <h2 id="roles-heading" className="font-semibold">
                            Role assignments
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Define event-specific roles and assign them to
                            people on the event team.
                        </p>
                    </div>

                    <form
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.65fr)_auto] sm:items-end"
                        onSubmit={(submitEvent) => {
                            submitEvent.preventDefault();
                            roleForm.post(
                                storePlanRole.url({ event: event.id }),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => roleForm.reset(),
                                },
                            );
                        }}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="plan-role-title">New role</Label>
                            <Input
                                id="plan-role-title"
                                list="plan-role-suggestions"
                                value={roleForm.data.title}
                                maxLength={100}
                                onChange={(change) =>
                                    roleForm.setData(
                                        'title',
                                        change.target.value,
                                    )
                                }
                                placeholder="e.g. Venue coordinator"
                                required
                            />
                            <datalist id="plan-role-suggestions">
                                {COMMON_ROLE_SUGGESTIONS.map((title) => (
                                    <option key={title} value={title} />
                                ))}
                            </datalist>
                            {roleForm.errors.title && (
                                <p className="text-sm text-destructive">
                                    {roleForm.errors.title}
                                </p>
                            )}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="new-role-assignee">Assign to</Label>
                            <Select
                                value={roleForm.data.user_id || 'unassigned'}
                                onValueChange={(value) =>
                                    roleForm.setData(
                                        'user_id',
                                        value === 'unassigned' ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="new-role-assignee"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="unassigned">
                                        Unassigned
                                    </SelectItem>
                                    {staff.map((member) => (
                                        <SelectItem
                                            key={member.id}
                                            value={member.id.toString()}
                                        >
                                            {member.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {roleForm.errors.user_id && (
                                <p className="text-sm text-destructive">
                                    {roleForm.errors.user_id}
                                </p>
                            )}
                        </div>
                        <Button type="submit" disabled={roleForm.processing}>
                            <Plus className="size-4" />
                            Add role
                        </Button>
                    </form>

                    <div className="space-y-2">
                        <div>
                            <p className="text-sm font-medium">
                                Common role suggestions
                            </p>
                            <p className="text-sm text-muted-foreground">
                                Add a typical event responsibility with one click.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {COMMON_ROLE_SUGGESTIONS.map((title) => (
                                <Button
                                    key={title}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={addingSuggestedRole}
                                    onClick={() => addSuggestedRole(title)}
                                >
                                    <Plus className="size-4" />
                                    {title}
                                </Button>
                            ))}
                        </div>
                    </div>

                    {roles.length === 0 ? (
                        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                            No roles assigned yet. Add a role such as event
                            lead, registration coordinator, or venue lead.
                        </p>
                    ) : (
                        <ul className="divide-y rounded-lg border">
                            {roles.map((role) => (
                                <li
                                    key={role.id}
                                    className="flex flex-wrap items-center gap-3 p-3"
                                >
                                    <span className="min-w-0 flex-1 text-sm font-medium">
                                        {role.title}
                                    </span>
                                    <Select
                                        value={
                                            role.user_id?.toString() ??
                                            'unassigned'
                                        }
                                        onValueChange={(value) =>
                                            updateRole(role, {
                                                user_id:
                                                    value === 'unassigned'
                                                        ? null
                                                        : Number(value),
                                            })
                                        }
                                    >
                                        <SelectTrigger
                                            aria-label={`Assign ${role.title}`}
                                            className="w-full sm:w-52"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="unassigned">
                                                Unassigned
                                            </SelectItem>
                                            {staff.map((member) => (
                                                <SelectItem
                                                    key={member.id}
                                                    value={member.id.toString()}
                                                >
                                                    {member.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove ${role.title} role`}
                                        onClick={() =>
                                            router.delete(
                                                destroyPlanRole.url({
                                                    event: event.id,
                                                    role: role.id,
                                                }),
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {staff.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            Add event team members in Event Details to assign
                            tasks and roles.
                        </p>
                    )}
                </section>
            </main>
        </>
    );
}
