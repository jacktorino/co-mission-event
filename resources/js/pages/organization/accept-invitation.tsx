import { Form, Head } from '@inertiajs/react';
import { Building2 } from 'lucide-react';
import invitations from '@/routes/organization/invitations';
import { Button } from '@/components/ui/button';

export default function AcceptOrganizationInvitation({
    organizationName,
    email,
    token,
}: {
    organizationName: string;
    email: string;
    token: string;
}) {
    return (
        <>
            <Head title="Accept organization invitation" />
            <main className="mx-auto flex min-h-[70svh] w-full max-w-2xl items-center px-5 py-12">
                <section className="w-full rounded-2xl border bg-card p-6 shadow-sm sm:p-10">
                    <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200">
                        <Building2 className="size-6" />
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Join {organizationName}
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        This invitation was sent to {email}. Accepting it will
                        add your account to this organization.
                    </p>
                    <Form {...invitations.accept.form(token)} className="mt-8">
                        {({ processing }) => (
                            <Button type="submit" disabled={processing}>
                                {processing ? 'Joining…' : 'Accept invitation'}
                            </Button>
                        )}
                    </Form>
                </section>
            </main>
        </>
    );
}
