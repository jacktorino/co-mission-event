import { Head, Link, router, useForm } from '@inertiajs/react';
import { Fragment, useState, type FormEvent } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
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
import {
    destroy as destroyUser,
    forceDestroy as forceDestroyUser,
    restore as restoreUser,
    store as storeUser,
    update as updateUser,
} from '@/routes/platform/users';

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

type Organization = {
    id: number;
    name: string;
};

type ManagedUser = {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    organization_id: number | null;
    organization_name: string | null;
    organization_role: 'owner' | 'admin' | 'member';
    organization_permissions: Permission[];
    is_platform_admin: boolean;
    deleted_at: string | null;
    can_delete: boolean;
    can_permanently_delete: boolean;
};

type UserFormData = {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
    organization_id: number | '';
    organization_role: 'owner' | 'admin' | 'member';
    organization_permissions: Permission[];
    is_platform_admin: boolean;
};

type UserPaginator = {
    data: ManagedUser[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};

const permissionLabels: Record<Permission, string> = {
    view_events: 'View organization events',
    manage_events: 'Create and manage events',
    manage_registrations: 'Manage registrations',
    manage_attendees: 'Manage attendees',
    manage_checkins: 'Manage check-ins',
    manage_event_features: 'Manage event features',
    manage_schedule: 'Manage schedules',
    manage_tickets: 'Manage tickets and payments',
    manage_profile: 'Manage organization profile',
    manage_staff: 'Manage staff',
    manage_departments: 'Manage departments',
    manage_permissions: 'Assign organization permissions',
    view_analytics: 'View analytics',
};

function UserEditor({
    user,
    organizations,
    availablePermissions,
}: {
    user?: ManagedUser;
    organizations: Organization[];
    availablePermissions: Permission[];
}) {
    const isEditing = user !== undefined;
    const [selectedPermissions, setSelectedPermissions] = useState<
        Permission[]
    >(user?.organization_permissions ?? []);
    const form = useForm<UserFormData>({
        name: user?.name ?? '',
        email: user?.email ?? '',
        password: '',
        password_confirmation: '',
        organization_id: user?.organization_id ?? '',
        organization_role: user?.organization_role ?? 'member',
        organization_permissions: user?.organization_permissions ?? [],
        is_platform_admin: user?.is_platform_admin ?? false,
    });

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (user !== undefined) {
            form.patch(updateUser.url(user.id), {
                onSuccess: () =>
                    form.reset('password', 'password_confirmation'),
            });

            return;
        }

        form.post(storeUser.url(), {
            onSuccess: () => {
                form.reset();
                setSelectedPermissions([]);
            },
        });
    }

    function togglePermission(permission: Permission): void {
        const nextPermissions = selectedPermissions.includes(permission)
            ? selectedPermissions.filter((value) => value !== permission)
            : [...selectedPermissions, permission];

        setSelectedPermissions(nextPermissions);
        form.setData('organization_permissions', nextPermissions);
    }

    return (
        <form onSubmit={submit} className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor={`user-name-${user?.id ?? 'new'}`}>
                        Name
                    </Label>
                    <Input
                        id={`user-name-${user?.id ?? 'new'}`}
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        required
                    />
                    <InputError message={form.errors.name} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor={`user-email-${user?.id ?? 'new'}`}>
                        Email
                    </Label>
                    <Input
                        id={`user-email-${user?.id ?? 'new'}`}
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
                <div className="grid gap-2">
                    <Label htmlFor={`user-password-${user?.id ?? 'new'}`}>
                        {isEditing ? 'New password (optional)' : 'Password'}
                    </Label>
                    <Input
                        id={`user-password-${user?.id ?? 'new'}`}
                        type="password"
                        autoComplete="new-password"
                        value={form.data.password}
                        onChange={(event) =>
                            form.setData('password', event.target.value)
                        }
                        required={!isEditing}
                    />
                    <InputError message={form.errors.password} />
                </div>
                <div className="grid gap-2">
                    <Label
                        htmlFor={`user-password-confirmation-${user?.id ?? 'new'}`}
                    >
                        Confirm password
                    </Label>
                    <Input
                        id={`user-password-confirmation-${user?.id ?? 'new'}`}
                        type="password"
                        autoComplete="new-password"
                        value={form.data.password_confirmation}
                        onChange={(event) =>
                            form.setData(
                                'password_confirmation',
                                event.target.value,
                            )
                        }
                        required={!isEditing || form.data.password !== ''}
                    />
                    <InputError message={form.errors.password_confirmation} />
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor={`user-organization-${user?.id ?? 'new'}`}>
                        Organization
                    </Label>
                    <Select
                        value={
                            form.data.organization_id === ''
                                ? 'none'
                                : form.data.organization_id.toString()
                        }
                        onValueChange={(value) => {
                            const organizationId =
                                value === 'none' ? '' : Number(value);
                            form.setData('organization_id', organizationId);

                            if (organizationId === '') {
                                form.setData('organization_role', 'member');
                                form.setData('organization_permissions', []);
                                setSelectedPermissions([]);
                            }
                        }}
                    >
                        <SelectTrigger
                            id={`user-organization-${user?.id ?? 'new'}`}
                            className="w-full"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">
                                No organization
                            </SelectItem>
                            {organizations.map((organization) => (
                                <SelectItem
                                    key={organization.id}
                                    value={organization.id.toString()}
                                >
                                    {organization.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.organization_id} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor={`user-role-${user?.id ?? 'new'}`}>
                        Organization role
                    </Label>
                    <Select
                        value={form.data.organization_role}
                        disabled={form.data.organization_id === ''}
                        onValueChange={(value) => {
                            if (
                                value === 'owner' ||
                                value === 'admin' ||
                                value === 'member'
                            ) {
                                form.setData('organization_role', value);
                            }
                        }}
                    >
                        <SelectTrigger
                            id={`user-role-${user?.id ?? 'new'}`}
                            className="w-full"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="owner">Owner</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="member">Member</SelectItem>
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.organization_role} />
                </div>
            </div>

            <label className="flex items-start gap-2 text-sm">
                <input
                    type="checkbox"
                    checked={form.data.is_platform_admin}
                    onChange={(event) =>
                        form.setData('is_platform_admin', event.target.checked)
                    }
                    className="mt-0.5 accent-green-700"
                />
                <span>Platform administrator</span>
            </label>
            <InputError message={form.errors.is_platform_admin} />

            {form.data.organization_id !== '' &&
            form.data.organization_role === 'member' ? (
                <fieldset className="grid gap-3">
                    <legend className="text-sm font-medium">
                        Organization permissions
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {availablePermissions.map((permission) => (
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
                                        togglePermission(permission)
                                    }
                                    className="mt-0.5 accent-green-700"
                                />
                                <span>{permissionLabels[permission]}</span>
                            </label>
                        ))}
                    </div>
                    <InputError
                        message={
                            form.errors.organization_permissions ??
                            form.errors['organization_permissions.0']
                        }
                    />
                </fieldset>
            ) : form.data.organization_id === '' ? (
                <p className="text-sm text-muted-foreground">
                    Organization permissions are available after assigning the
                    user to an organization.
                </p>
            ) : (
                <p className="text-sm text-muted-foreground">
                    Organization owners and administrators receive all
                    organization permissions.
                </p>
            )}

            {user?.email_verified_at === null && isEditing && (
                <p className="text-sm text-muted-foreground">
                    This user must verify their email before using the
                    application.
                </p>
            )}

            <div>
                <Button type="submit" disabled={form.processing}>
                    {form.processing
                        ? 'Saving...'
                        : isEditing
                          ? 'Save user'
                          : 'Create user'}
                </Button>
            </div>
        </form>
    );
}

export default function PlatformUsers({
    users,
    organizations,
    availablePermissions,
    currentUserId,
}: {
    users: UserPaginator;
    organizations: Organization[];
    availablePermissions: Permission[];
    currentUserId: number;
}) {
    const [editingUserId, setEditingUserId] = useState<number | null>(null);

    return (
        <>
            <Head title="Platform users" />
            <main className="mx-auto grid w-full max-w-7xl gap-8 p-4 sm:p-6">
                <Heading
                    title="Platform users"
                    description="Create accounts, manage organization permissions, and control platform access."
                />

                <section className="grid gap-4 rounded-xl border p-5">
                    <Heading
                        title="Create user"
                        description="New users receive an email verification link before they can use the application."
                        variant="small"
                    />
                    <UserEditor
                        organizations={organizations}
                        availablePermissions={availablePermissions}
                    />
                </section>

                <section className="grid gap-4">
                    <div>
                        <h2
                            id="platform-users-heading"
                            className="text-lg font-semibold"
                        >
                            All users
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {users.total} account{users.total === 1 ? '' : 's'}
                        </p>
                    </div>

                    {users.data.length === 0 ? (
                        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                            There are no users to display.
                        </p>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border">
                            <table
                                aria-labelledby="platform-users-heading"
                                className="w-full min-w-[900px] text-left text-sm"
                            >
                                <thead className="bg-muted/50 text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            User
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Organization
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Access
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Account status
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {users.data.map((user) => (
                                        <Fragment key={user.id}>
                                            <tr>
                                                <td className="px-4 py-3 align-top">
                                                    <div className="grid gap-1">
                                                        <span className="font-medium text-foreground">
                                                            {user.name}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {user.email}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    <div className="grid gap-1">
                                                        <span>
                                                            {user.organization_name ??
                                                                'No organization'}
                                                        </span>
                                                        <span className="text-muted-foreground capitalize">
                                                            {
                                                                user.organization_role
                                                            }
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    {user.is_platform_admin ? (
                                                        <span className="rounded-full border px-2.5 py-1 text-xs">
                                                            Platform admin
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            {user.organization_name ===
                                                            null
                                                                ? 'Standard user'
                                                                : 'Organization user'}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    <div className="flex flex-wrap gap-2">
                                                        <span
                                                            className={
                                                                user.deleted_at ===
                                                                null
                                                                    ? 'rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-900 dark:bg-green-950 dark:text-green-100'
                                                                    : 'rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground'
                                                            }
                                                        >
                                                            {user.deleted_at ===
                                                            null
                                                                ? 'Active'
                                                                : 'Deactivated'}
                                                        </span>
                                                        <span className="rounded-full border px-2.5 py-1 text-xs">
                                                            {user.email_verified_at ===
                                                            null
                                                                ? 'Email unverified'
                                                                : 'Email verified'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 align-top">
                                                    <div className="flex flex-wrap gap-2">
                                                        {user.deleted_at ===
                                                        null ? (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() =>
                                                                        setEditingUserId(
                                                                            editingUserId ===
                                                                                user.id
                                                                                ? null
                                                                                : user.id,
                                                                        )
                                                                    }
                                                                >
                                                                    {editingUserId ===
                                                                    user.id
                                                                        ? 'Close'
                                                                        : 'Edit'}
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    disabled={
                                                                        !user.can_delete
                                                                    }
                                                                    onClick={() => {
                                                                        if (
                                                                            window.confirm(
                                                                                `Deactivate ${user.name}? Their account and activity history will be retained.`,
                                                                            )
                                                                        ) {
                                                                            router.delete(
                                                                                destroyUser.url(
                                                                                    user.id,
                                                                                ),
                                                                            );
                                                                        }
                                                                    }}
                                                                >
                                                                    Deactivate
                                                                </Button>
                                                            </>
                                                        ) : (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    router.post(
                                                                        restoreUser.url(
                                                                            user.id,
                                                                        ),
                                                                    )
                                                                }
                                                            >
                                                                Reactivate
                                                            </Button>
                                                        )}
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="sm"
                                                            disabled={
                                                                !user.can_permanently_delete
                                                            }
                                                            onClick={() => {
                                                                if (
                                                                    window.confirm(
                                                                        `Permanently delete ${user.name}? This also permanently deletes events they organized and all linked registrations, tickets, certificates, and activity. This cannot be undone.`,
                                                                    )
                                                                ) {
                                                                    router.delete(
                                                                        forceDestroyUser.url(
                                                                            user.id,
                                                                        ),
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            Delete user
                                                        </Button>
                                                    </div>
                                                    {user.id ===
                                                        currentUserId && (
                                                        <p className="mt-2 text-xs text-muted-foreground">
                                                            You cannot
                                                            deactivate or delete
                                                            your own account.
                                                        </p>
                                                    )}
                                                    {!user.can_delete &&
                                                        !user.can_permanently_delete &&
                                                        user.id !==
                                                            currentUserId && (
                                                            <p className="mt-2 text-xs text-muted-foreground">
                                                                The last active
                                                                platform
                                                                administrator or
                                                                organization
                                                                owner cannot be
                                                                removed.
                                                            </p>
                                                        )}
                                                </td>
                                            </tr>
                                            {editingUserId === user.id &&
                                                user.deleted_at === null && (
                                                    <tr>
                                                        <td
                                                            colSpan={5}
                                                            className="bg-muted/20 px-4 py-5"
                                                        >
                                                            <UserEditor
                                                                user={user}
                                                                organizations={
                                                                    organizations
                                                                }
                                                                availablePermissions={
                                                                    availablePermissions
                                                                }
                                                            />
                                                        </td>
                                                    </tr>
                                                )}
                                        </Fragment>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {(users.prev_page_url !== null ||
                    users.next_page_url !== null) && (
                    <nav
                        aria-label="User pagination"
                        className="flex items-center justify-between"
                    >
                        {users.prev_page_url !== null ? (
                            <Button variant="outline" asChild>
                                <Link href={users.prev_page_url}>Previous</Link>
                            </Button>
                        ) : (
                            <span />
                        )}
                        <p className="text-sm text-muted-foreground">
                            Page {users.current_page} of {users.last_page}
                        </p>
                        {users.next_page_url !== null ? (
                            <Button variant="outline" asChild>
                                <Link href={users.next_page_url}>Next</Link>
                            </Button>
                        ) : (
                            <span />
                        )}
                    </nav>
                )}
            </main>
        </>
    );
}
