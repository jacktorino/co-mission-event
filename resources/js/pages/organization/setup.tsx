import { Form, Head } from '@inertiajs/react';
import { Building2 } from 'lucide-react';
import OrganizationSetupController from '@/actions/App/Http/Controllers/OrganizationSetupController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function OrganizationSetup() {
    return (
        <>
            <Head title="Set up your organization" />
            <main className="mx-auto flex min-h-[70svh] w-full max-w-2xl items-center px-5 py-12">
                <section className="flex w-full flex-col rounded-2xl border bg-card p-6 shadow-sm sm:p-10">
                    <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200">
                        <Building2 className="size-6" />
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        What is your organization called?
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Set up your organization to manage events, staff, and
                        departments in one place.
                    </p>

                    <Form
                        {...OrganizationSetupController.store.form()}
                        className="mt-8 space-y-5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="organization-name">
                                        Organization name
                                    </Label>
                                    <Input
                                        id="organization-name"
                                        name="name"
                                        autoFocus
                                        required
                                        maxLength={255}
                                        placeholder="e.g. Univerisity of the Visayas"
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <Button
                                    type="submit"
                                    className="self-end"
                                    disabled={processing}
                                >
                                    {processing
                                        ? 'Creating…'
                                        : 'Create organization'}
                                </Button>
                            </>
                        )}
                    </Form>
                </section>
            </main>
        </>
    );
}
