import { Form, Head, useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { OrganizationShell } from '@/components/organization-shell';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { cn } from '@/lib/utils';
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
import staffRoutes, {
    invite as inviteRoute,
    update as updateRoute,
} from '@/routes/organization/staff';
import invitationRoutes from '@/routes/organization/invitations';

type Permission =
    | 'view_events'
    | 'manage_events'
    | 'manage_registrations'
    | 'manage_attendees'
    | 'manage_checkins'
    | 'manage_event_features'
    | 'manage_schedule'
    | 'manage_tickets'
    | 'manage_profile'
    | 'manage_staff'
    | 'manage_departments'
    | 'manage_permissions'
    | 'view_analytics';

type Member = {
    id: number;
    name: string;
    email: string;
    role: 'owner' | 'admin' | 'member';
    permissions: Permission[];
    department: string | null;
    department_id: number | null;
};

type Department = { id: number; name: string };
type Invitation = {
    id: number;
    email: string;
    role: string;
    expires_at: string;
};
type ManagementPermissions = {
    manageStaff: boolean;
    manageDepartments: boolean;
    manageEventFeatures: boolean;
    viewAnalytics: boolean;
    managePermissions: boolean;
};

const permissionLabels: Record<Permission, string> = {
    view_events: 'View organization events',
    manage_events: 'Create and manage events',
    manage_registrations: 'Manage registrations',
    manage_attendees: 'Manage attendees',
    manage_checkins: 'Manage check-ins and event-day operations',
    manage_event_features: 'Configure event features and content',
    manage_schedule: 'Manage schedules',
    manage_tickets: 'Manage tickets and payments',
    manage_profile: 'Manage profile and branding',
    manage_staff: 'Manage staff and invitations',
    manage_departments: 'Manage departments',
    manage_permissions: 'Assign organization permissions',
    view_analytics: 'View organization analytics',
};

function InviteStaffForm({
    availablePermissions,
    canManagePermissions,
}: {
    availablePermissions: Permission[];
    canManagePermissions: boolean;
}) {
    const form = useForm<{
        email: string;
        role: 'admin' | 'member';
        permissions: Permission[];
    }>({
        email: '',
        role: 'member',
        permissions: ['view_events'],
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(inviteRoute.url(), {
            onSuccess: () => form.reset(),
        });
    }

    function togglePermission(permission: Permission) {
        form.setData(
            'permissions',
            form.data.permissions.includes(permission)
                ? form.data.permissions.filter((value) => value !== permission)
                : [...form.data.permissions, permission],
        );
    }

    return (
        <form
            onSubmit={submit}
            className="flex flex-col space-y-5 rounded-xl border p-5"
        >
            <div>
                <h2 className="font-semibold">Invite staff</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    We’ll email a one-time invitation link that expires after
                    seven days.
                </p>
            </div>
            <div
                className={cn(
                    'grid gap-4',
                    canManagePermissions && 'sm:grid-cols-[1fr_180px]',
                )}
            >
                <div className="grid gap-2">
                    <Label htmlFor="invite-email">Email address</Label>
                    <Input
                        id="invite-email"
                        type="email"
                        autoComplete="email"
                        value={form.data.email}
                        onChange={(event) =>
                            form.setData('email', event.target.value)
                        }
                        required
                    />
                    <InputError message={form.errors.email} />
                </div>
                {canManagePermissions && (
                    <div className="grid gap-2">
                        <Label htmlFor="invite-role">Role label</Label>
                        <Select
                            value={form.data.role}
                            onValueChange={(value) => {
                                if (value === 'admin' || value === 'member') {
                                    form.setData('role', value);
                                }
                            }}
                        >
                            <SelectTrigger id="invite-role" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="member">Staff</SelectItem>
                                <SelectItem value="admin">
                                    Administrator
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>
            {canManagePermissions ? (
                <fieldset className="grid gap-3">
                    <legend className="text-sm font-medium">Permissions</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {availablePermissions.map((permission) => (
                            <label
                                key={permission}
                                className="flex items-start gap-2 text-sm"
                            >
                                <input
                                    type="checkbox"
                                    checked={form.data.permissions.includes(
                                        permission,
                                    )}
                                    onChange={() =>
                                        togglePermission(permission)
                                    }
                                    className="mt-0.5 accent-green-700"
                                />
                                <span>{permissionLabels[permission]}</span>
                            </label>
                        ))}
                    </div>
                    <InputError message={form.errors.permissions} />
                </fieldset>
            ) : (
                <p className="text-sm text-muted-foreground">
                    Invited staff will receive basic event viewing access.
                    Permission changes can be made by an organization
                    administrator.
                </p>
            )}
            <Button
                type="submit"
                className="self-end"
                disabled={form.processing}
            >
                {form.processing ? 'Sending…' : 'Send invitation'}
            </Button>
        </form>
    );
}

function MemberCard({
    member,
    departments,
    permissions,
}: {
    member: Member;
    departments: Department[];
    permissions: Permission[];
}) {
    const [selectedPermissions, setSelectedPermissions] = useState<
        Permission[]
    >(member.permissions);
    const canEditPermissions = permissions.length > 0;
    const form = useForm<{
        role: 'admin' | 'member';
        department_id: number | '';
        permissions: Permission[];
    }>({
        role: member.role === 'admin' ? 'admin' : 'member',
        department_id: member.department_id ?? '',
        permissions: member.permissions,
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.patch(updateRoute.url(member.id));
    }

    function togglePermission(permission: Permission) {
        const nextPermissions = selectedPermissions.includes(permission)
            ? selectedPermissions.filter((value) => value !== permission)
            : [...selectedPermissions, permission];
        setSelectedPermissions(nextPermissions);
        form.setData('permissions', nextPermissions);
    }

    return (
        <article className="rounded-xl border p-5">
            <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="font-semibold">{member.name}</h3>
                    <p className="text-sm text-muted-foreground">
                        {member.email}
                    </p>
                </div>
                <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-900 capitalize dark:bg-green-950 dark:text-green-100">
                    {member.role}
                </span>
            </header>

            {member.role !== 'owner' && (
                <div className="space-y-4">
                    {canEditPermissions ? (
                        <>
                            <form onSubmit={submit} className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor={`role-${member.id}`}>
                                            Role label
                                        </Label>
                                        <Select
                                            value={form.data.role}
                                            onValueChange={(value) => {
                                                if (
                                                    value === 'admin' ||
                                                    value === 'member'
                                                ) {
                                                    form.setData('role', value);
                                                }
                                            }}
                                        >
                                            <SelectTrigger
                                                id={`role-${member.id}`}
                                                className="w-full"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="member">
                                                    Staff
                                                </SelectItem>
                                                <SelectItem value="admin">
                                                    Administrator
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor={`department-${member.id}`}
                                        >
                                            Department
                                        </Label>
                                        <Select
                                            value={
                                                form.data.department_id === ''
                                                    ? 'none'
                                                    : form.data.department_id.toString()
                                            }
                                            onValueChange={(value) =>
                                                form.setData(
                                                    'department_id',
                                                    value === 'none'
                                                        ? ''
                                                        : Number(value),
                                                )
                                            }
                                        >
                                            <SelectTrigger
                                                id={`department-${member.id}`}
                                                className="w-full"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">
                                                    No department
                                                </SelectItem>
                                                {departments.map(
                                                    (department) => (
                                                        <SelectItem
                                                            key={department.id}
                                                            value={department.id.toString()}
                                                        >
                                                            {department.name}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <InputError
                                            message={form.errors.department_id}
                                        />
                                    </div>
                                </div>
                                <fieldset className="grid gap-2">
                                    <legend className="text-sm font-medium">
                                        Permissions
                                    </legend>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {permissions.map((permission) => (
                                            <label
                                                key={permission}
                                                className="flex items-start gap-2 text-sm"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selectedPermissions.includes(
                                                        permission,
                                                    )}
                                                    onChange={() =>
                                                        togglePermission(
                                                            permission,
                                                        )
                                                    }
                                                    className="mt-0.5 accent-green-700"
                                                />
                                                <span>
                                                    {
                                                        permissionLabels[
                                                            permission
                                                        ]
                                                    }
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={form.processing}
                                >
                                    Save permissions
                                </Button>
                            </form>
                            <Form {...staffRoutes.remove.form(member.id)}>
                                {({ processing }) => (
                                    <Button
                                        type="submit"
                                        size="sm"
                                        variant="destructive"
                                        disabled={processing}
                                    >
                                        Remove staff
                                    </Button>
                                )}
                            </Form>
                        </>
                    ) : (
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-sm text-muted-foreground">
                                Department: {member.department ?? 'None'}
                            </p>
                            <Form {...staffRoutes.remove.form(member.id)}>
                                {({ processing }) => (
                                    <Button
                                        type="submit"
                                        size="sm"
                                        variant="destructive"
                                        disabled={processing}
                                    >
                                        Remove staff
                                    </Button>
                                )}
                            </Form>
                        </div>
                    )}
                </div>
            )}
        </article>
    );
}

export default function OrganizationStaff({
    members,
    invitations,
    departments,
    availablePermissions,
    memberPermissions,
}: {
    members: Member[];
    invitations: Invitation[];
    departments: Department[];
    availablePermissions: Permission[];
    memberPermissions: ManagementPermissions;
}) {
    return (
        <>
            <Head title="Organization staff" />
            <OrganizationShell active="staff" permissions={memberPermissions}>
                <Heading
                    title="Staff"
                    description="Invite colleagues and manage their organization access."
                />

                <InviteStaffForm
                    availablePermissions={availablePermissions}
                    canManagePermissions={memberPermissions.managePermissions}
                />

                <section className="mt-8 space-y-4">
                    <div className="flex items-end justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold">
                                Current staff
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {members.length} member
                                {members.length === 1 ? '' : 's'}
                            </p>
                        </div>
                    </div>
                    {members.map((member) => (
                        <MemberCard
                            key={member.id}
                            member={member}
                            departments={departments}
                            permissions={
                                memberPermissions.managePermissions
                                    ? availablePermissions
                                    : []
                            }
                        />
                    ))}
                </section>

                <section className="mt-8 space-y-4">
                    <div>
                        <h2 className="text-lg font-semibold">
                            Pending invitations
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Invitations expire seven days after they are sent.
                        </p>
                    </div>
                    {invitations.length === 0 ? (
                        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                            There are no pending invitations.
                        </p>
                    ) : (
                        <div className="divide-y rounded-xl border">
                            {invitations.map((invitation) => (
                                <div
                                    key={invitation.id}
                                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                                >
                                    <div>
                                        <p className="font-medium">
                                            {invitation.email}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {invitation.role} · expires{' '}
                                            {new Date(
                                                invitation.expires_at,
                                            ).toLocaleDateString()}
                                        </p>
                                    </div>
                                    <Form
                                        {...invitationRoutes.revoke.form(
                                            invitation.id,
                                        )}
                                    >
                                        {({ processing }) => (
                                            <Button
                                                type="submit"
                                                size="sm"
                                                variant="outline"
                                                disabled={processing}
                                            >
                                                Revoke
                                            </Button>
                                        )}
                                    </Form>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </OrganizationShell>
        </>
    );
}
