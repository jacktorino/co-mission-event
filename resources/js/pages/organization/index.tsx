import { Form, Head } from '@inertiajs/react';
import OrganizationController from '@/actions/App/Http/Controllers/OrganizationController';
import { OrganizationShell } from '@/components/organization-shell';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Organization = {
    id: number;
    name: string;
    description: string | null;
    website: string | null;
    phone: string | null;
    primary_color: string;
    logo_url: string | null;
};

type Permissions = {
    manageProfile: boolean;
    manageStaff: boolean;
    manageDepartments: boolean;
    manageEventFeatures: boolean;
    viewAnalytics: boolean;
};

export default function OrganizationProfile({
    organization,
    permissions,
}: {
    organization: Organization;
    permissions: Permissions;
}) {
    return (
        <>
            <Head title="Organization profile" />
            <OrganizationShell active="profile" permissions={permissions}>
                <Heading
                    title="Organization profile"
                    description="Manage your organization details and visual branding."
                />

                {permissions.manageProfile ? (
                    <Form
                        {...OrganizationController.update.form()}
                        className="flex max-w-3xl flex-col space-y-6"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="name">
                                        Organization name
                                    </Label>
                                    <Input
                                        id="name"
                                        name="name"
                                        defaultValue={organization.name}
                                        required
                                    />
                                    <InputError message={errors.name} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="description">
                                        Description
                                    </Label>
                                    <textarea
                                        id="description"
                                        name="description"
                                        defaultValue={
                                            organization.description ?? ''
                                        }
                                        rows={4}
                                        className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                                    />
                                    <InputError message={errors.description} />
                                </div>

                                <div className="grid gap-5 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="website">Website</Label>
                                        <Input
                                            id="website"
                                            name="website"
                                            type="url"
                                            defaultValue={
                                                organization.website ?? ''
                                            }
                                            placeholder="https://example.com"
                                        />
                                        <InputError message={errors.website} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="phone">Phone</Label>
                                        <Input
                                            id="phone"
                                            name="phone"
                                            type="tel"
                                            defaultValue={
                                                organization.phone ?? ''
                                            }
                                        />
                                        <InputError message={errors.phone} />
                                    </div>
                                </div>

                                <section className="space-y-4 rounded-xl border p-5">
                                    <div>
                                        <h2 className="font-medium">
                                            Branding
                                        </h2>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            Choose a brand color and upload an
                                            organization logo.
                                        </p>
                                    </div>
                                    {organization.logo_url && (
                                        <img
                                            src={organization.logo_url}
                                            alt={`${organization.name} logo`}
                                            className="size-20 rounded-lg border object-contain p-2"
                                        />
                                    )}
                                    <div className="grid gap-2">
                                        <Label htmlFor="logo">Logo</Label>
                                        <FileDropzone
                                            id="logo"
                                            name="logo"
                                            accept="image/png,image/jpeg,image/webp"
                                            description="PNG, JPG, or WebP organization logo"
                                        />
                                        <InputError message={errors.logo} />
                                    </div>
                                    {organization.logo_url && (
                                        <label className="flex items-center gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                name="remove_logo"
                                                value="1"
                                            />
                                            Remove current logo
                                        </label>
                                    )}
                                    <div className="grid gap-2">
                                        <Label htmlFor="primary-color">
                                            Primary color
                                        </Label>
                                        <div className="flex items-center gap-3">
                                            <Input
                                                id="primary-color"
                                                name="primary_color"
                                                type="color"
                                                defaultValue={
                                                    organization.primary_color
                                                }
                                                className="w-16 p-1"
                                                required
                                            />
                                            <span className="text-sm text-muted-foreground">
                                                {organization.primary_color}
                                            </span>
                                        </div>
                                        <InputError
                                            message={errors.primary_color}
                                        />
                                    </div>
                                </section>

                                <Button
                                    type="submit"
                                    className="self-end"
                                    disabled={processing}
                                >
                                    {processing
                                        ? 'Saving…'
                                        : 'Save organization'}
                                </Button>
                            </>
                        )}
                    </Form>
                ) : (
                    <section className="max-w-3xl space-y-5 rounded-xl border p-5">
                        <div className="flex items-center gap-4">
                            {organization.logo_url && (
                                <img
                                    src={organization.logo_url}
                                    alt=""
                                    className="size-16 rounded-lg border object-contain p-2"
                                />
                            )}
                            <div>
                                <h2 className="text-lg font-semibold">
                                    {organization.name}
                                </h2>
                                {organization.website && (
                                    <a
                                        className="text-sm text-primary underline"
                                        href={organization.website}
                                    >
                                        {organization.website}
                                    </a>
                                )}
                            </div>
                        </div>
                        {organization.description && (
                            <p className="text-sm text-muted-foreground">
                                {organization.description}
                            </p>
                        )}
                        <p className="text-sm">
                            Brand color: {organization.primary_color}
                        </p>
                    </section>
                )}
            </OrganizationShell>
        </>
    );
}
