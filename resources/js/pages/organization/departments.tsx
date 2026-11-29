import { Form, Head } from '@inertiajs/react';
import OrganizationDepartmentController from '@/actions/App/Http/Controllers/OrganizationDepartmentController';
import { OrganizationShell } from '@/components/organization-shell';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Department = {
    id: number;
    name: string;
    description: string | null;
    users_count: number;
};

type Permissions = {
    manageStaff: boolean;
    manageDepartments: boolean;
    manageEventFeatures: boolean;
    viewAnalytics: boolean;
};

export default function OrganizationDepartments({
    departments,
    permissions,
}: {
    departments: Department[];
    permissions: Permissions;
}) {
    return (
        <>
            <Head title="Departments" />
            <OrganizationShell active="departments" permissions={permissions}>
                <Heading
                    title="Departments"
                    description="Group staff into departments to reflect your organization structure."
                />

                <Form
                    {...OrganizationDepartmentController.store.form()}
                    className="mb-8 grid max-w-3xl gap-4 rounded-xl border p-5 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="department-name">
                                    Department name
                                </Label>
                                <Input
                                    id="department-name"
                                    name="name"
                                    required
                                    maxLength={100}
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="department-description">
                                    Description
                                </Label>
                                <Input
                                    id="department-description"
                                    name="description"
                                    maxLength={1000}
                                />
                                <InputError message={errors.description} />
                            </div>
                            <Button type="submit" disabled={processing}>
                                Add department
                            </Button>
                        </>
                    )}
                </Form>

                {departments.length === 0 ? (
                    <div className="max-w-3xl rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                        No departments yet. Add one above to organize your
                        staff.
                    </div>
                ) : (
                    <div className="grid max-w-3xl gap-4">
                        {departments.map((department) => (
                            <article
                                key={department.id}
                                className="rounded-xl border p-5"
                            >
                                <div className="mb-4 flex items-center justify-between gap-4">
                                    <div>
                                        <h2 className="font-semibold">
                                            {department.name}
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            {department.users_count} staff
                                            member
                                            {department.users_count === 1
                                                ? ''
                                                : 's'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                                    <Form
                                        {...OrganizationDepartmentController.update.form(
                                            department.id,
                                        )}
                                        className="grid flex-1 gap-3 sm:grid-cols-2"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor={`department-${department.id}-name`}
                                                    >
                                                        Name
                                                    </Label>
                                                    <Input
                                                        id={`department-${department.id}-name`}
                                                        name="name"
                                                        defaultValue={
                                                            department.name
                                                        }
                                                        required
                                                    />
                                                    <InputError
                                                        message={errors.name}
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor={`department-${department.id}-description`}
                                                    >
                                                        Description
                                                    </Label>
                                                    <Input
                                                        id={`department-${department.id}-description`}
                                                        name="description"
                                                        defaultValue={
                                                            department.description ??
                                                            ''
                                                        }
                                                    />
                                                    <InputError
                                                        message={
                                                            errors.description
                                                        }
                                                    />
                                                </div>
                                                <Button
                                                    type="submit"
                                                    variant="outline"
                                                    disabled={processing}
                                                    className="sm:col-span-2 sm:justify-self-start"
                                                >
                                                    Save changes
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                    <Form
                                        {...OrganizationDepartmentController.destroy.form(
                                            department.id,
                                        )}
                                    >
                                        {({ processing }) => (
                                            <Button
                                                type="submit"
                                                variant="destructive"
                                                disabled={processing}
                                            >
                                                Delete
                                            </Button>
                                        )}
                                    </Form>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </OrganizationShell>
        </>
    );
}
