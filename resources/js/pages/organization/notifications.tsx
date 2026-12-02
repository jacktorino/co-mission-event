import { type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import OrganizationNotificationTemplateController from '@/actions/App/Http/Controllers/OrganizationNotificationTemplateController';
import { OrganizationShell } from '@/components/organization-shell';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type NotificationTemplate = {
    type: string;
    label: string;
    description: string;
    subject: string;
    body: string;
};

type TemplateFormData = {
    templates: Record<string, { subject: string; body: string }>;
};

export default function OrganizationNotifications({
    templates,
    placeholders,
    permissions,
}: {
    templates: NotificationTemplate[];
    placeholders: string[];
    permissions: {
        manageStaff: boolean;
        manageDepartments: boolean;
        manageEventFeatures: boolean;
        viewAnalytics: boolean;
    };
}) {
    const form = useForm<TemplateFormData>({
        templates: Object.fromEntries(
            templates.map((template) => [
                template.type,
                { subject: template.subject, body: template.body },
            ]),
        ),
    });

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        form.put(OrganizationNotificationTemplateController.update.url(), {
            preserveScroll: true,
        });
    }

    function updateTemplate(
        type: string,
        field: 'subject' | 'body',
        value: string,
    ): void {
        form.setData('templates', {
            ...form.data.templates,
            [type]: {
                ...form.data.templates[type],
                [field]: value,
            },
        });
    }

    return (
        <>
            <Head title="Notifications & communication" />
            <OrganizationShell active="notifications" permissions={permissions}>
                <div className="space-y-8">
                    <Heading
                        title="Notifications & communication"
                        description="Customize the email and attendee inbox messages used across your organization."
                    />

                    <section className="max-w-3xl rounded-xl border bg-muted/30 p-5">
                        <h2 className="font-semibold">
                            Available placeholders
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Placeholders are replaced with event or attendee
                            details when a message is sent.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {placeholders.map((placeholder) => (
                                <code
                                    key={placeholder}
                                    className="rounded bg-background px-2 py-1 text-xs"
                                >
                                    {'{' + placeholder + '}'}
                                </code>
                            ))}
                        </div>
                    </section>

                    <form
                        onSubmit={submit}
                        className="flex max-w-3xl flex-col space-y-5"
                    >
                        {templates.map((template) => (
                            <section
                                key={template.type}
                                className="space-y-4 rounded-xl border p-5"
                            >
                                <div>
                                    <h2 className="font-semibold">
                                        {template.label}
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        {template.description}
                                    </p>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor={`${template.type}-subject`}>
                                        Email subject
                                    </Label>
                                    <Input
                                        id={`${template.type}-subject`}
                                        value={
                                            form.data.templates[template.type]
                                                ?.subject ?? ''
                                        }
                                        onChange={(event) =>
                                            updateTemplate(
                                                template.type,
                                                'subject',
                                                event.target.value,
                                            )
                                        }
                                        maxLength={320}
                                    />
                                    <InputError
                                        message={
                                            form.errors[
                                                `templates.${template.type}.subject`
                                            ]
                                        }
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor={`${template.type}-body`}>
                                        Email and inbox message
                                    </Label>
                                    <textarea
                                        id={`${template.type}-body`}
                                        value={
                                            form.data.templates[template.type]
                                                ?.body ?? ''
                                        }
                                        onChange={(event) =>
                                            updateTemplate(
                                                template.type,
                                                'body',
                                                event.target.value,
                                            )
                                        }
                                        maxLength={5000}
                                        rows={5}
                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                    />
                                    <InputError
                                        message={
                                            form.errors[
                                                `templates.${template.type}.body`
                                            ]
                                        }
                                    />
                                </div>
                            </section>
                        ))}

                        <InputError message={form.errors.templates} />
                        <Button
                            type="submit"
                            className="self-end"
                            disabled={form.processing}
                        >
                            {form.processing
                                ? 'Saving...'
                                : 'Save notification templates'}
                        </Button>
                    </form>
                </div>
            </OrganizationShell>
        </>
    );
}
