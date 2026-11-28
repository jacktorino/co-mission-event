import { Form, Head } from '@inertiajs/react';
import { Button } from '@/components/ui/button';

type RegistrationHistoryEntry = {
    status: string;
    changed_at: string | null;
    note: string | null;
};

type RegistrationAnswer = {
    question: string;
    answer: string;
};

type RegistrationDetails = {
    id: number;
    event_title: string;
    name: string;
    status: string;
    registered_at: string | null;
    can_cancel: boolean;
    cancel_url: string;
    answers: RegistrationAnswer[];
    history: RegistrationHistoryEntry[];
};

function formatDate(value: string | null): string {
    if (value === null) {
        return 'Unknown date';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

export default function RegistrationShow({
    registration,
}: {
    registration: RegistrationDetails;
}) {
    return (
        <>
            <Head title={`Registration for ${registration.event_title}`} />
            <main className="mx-auto min-h-screen w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
                <header className="space-y-2">
                    <p className="text-sm font-medium text-primary">
                        Event registration
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {registration.event_title}
                    </h1>
                    <p className="text-muted-foreground">
                        Registration for {registration.name}
                    </p>
                </header>

                <section className="space-y-4 rounded-xl border p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                Current status
                            </p>
                            <p className="font-semibold capitalize">
                                {registration.status}
                            </p>
                        </div>
                        {registration.can_cancel && (
                            <Form
                                action={registration.cancel_url}
                                method="post"
                            >
                                {({ processing }) => (
                                    <Button
                                        type="submit"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        {processing
                                            ? 'Cancelling…'
                                            : 'Cancel registration'}
                                    </Button>
                                )}
                            </Form>
                        )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Registered {formatDate(registration.registered_at)}
                    </p>
                </section>

                {registration.answers.length > 0 && (
                    <section className="space-y-3 rounded-xl border p-5">
                        <h2 className="font-semibold">Your answers</h2>
                        <dl className="grid gap-3">
                            {registration.answers.map((answer) => (
                                <div key={answer.question}>
                                    <dt className="text-sm text-muted-foreground">
                                        {answer.question}
                                    </dt>
                                    <dd className="font-medium">
                                        {answer.answer || '—'}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                )}

                <section className="space-y-4 rounded-xl border p-5">
                    <h2 className="font-semibold">Registration history</h2>
                    <ol className="grid gap-4">
                        {registration.history.map((entry, index) => (
                            <li
                                key={`${entry.changed_at ?? 'status'}-${index}`}
                                className="border-l-2 border-primary/30 pl-4"
                            >
                                <p className="font-medium capitalize">
                                    {entry.status}
                                </p>
                                {entry.note && (
                                    <p className="text-sm text-muted-foreground">
                                        {entry.note}
                                    </p>
                                )}
                                <time className="text-xs text-muted-foreground">
                                    {formatDate(entry.changed_at)}
                                </time>
                            </li>
                        ))}
                    </ol>
                </section>
            </main>
        </>
    );
}
