import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import {
    approve as approveRegistration,
    cancel as cancelRegistration,
    index as registrationsIndex,
    reject as rejectRegistration,
} from '@/actions/App/Http/Controllers/EventRegistrationController';
import { index as attendeesIndex } from '@/actions/App/Http/Controllers/EventAttendeeController';
import { Button } from '@/components/ui/button';
import { myEvents } from '@/routes';

type RegistrationStatus =
    | 'pending'
    | 'confirmed'
    | 'waitlisted'
    | 'cancelled'
    | 'rejected';

type RegistrationRecord = {
    id: number;
    name: string;
    email: string;
    status: RegistrationStatus;
    registered_at: string | null;
    answers: Array<{ question: string; answer: string }>;
    history: Array<{
        status: string;
        changed_at?: string | null;
        note?: string | null;
    }>;
};

type PaginatedRegistrations = {
    data: RegistrationRecord[];
    links: Array<{
        url: string | null;
        label: string;
        active: boolean;
    }>;
};

type Filter = 'all' | RegistrationStatus;

const filters: Array<{ value: Filter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'waitlisted', label: 'Waitlist' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'rejected', label: 'Rejected' },
];

function formatDate(value: string | null): string {
    if (value === null) {
        return 'Unknown date';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

function postAction(url: string) {
    router.post(url, {}, { preserveScroll: true });
}

export default function EventRegistrations({
    event,
    registrations,
    statusCounts,
    activeStatus,
}: {
    event: {
        id: number;
        title: string;
        capacity: number | null;
        registration_requires_approval: boolean;
    };
    registrations: PaginatedRegistrations;
    statusCounts: Record<string, number>;
    activeStatus: Filter;
}) {
    return (
        <>
            <Head title={`Registrations - ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                        <Link
                            href={myEvents()}
                            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                        >
                            <ArrowLeft className="size-4" />
                            Back to Event Management
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                Registrations
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {event.title}
                                {event.capacity === null
                                    ? ''
                                    : ` · ${(statusCounts.confirmed ?? 0) + (statusCounts.pending ?? 0)} confirmed/pending of ${event.capacity} places`}
                            </p>
                        </div>
                    </div>
                    <div className="rounded-lg border px-4 py-3 text-sm">
                        <span className="text-muted-foreground">
                            Approval:{' '}
                        </span>
                        <span className="font-medium">
                            {event.registration_requires_approval
                                ? 'Required'
                                : 'Automatic'}
                        </span>
                    </div>
                    <Button asChild variant="outline">
                        <Link href={attendeesIndex.url(event.id)}>
                            Attendee management
                        </Link>
                    </Button>
                </header>

                <nav
                    aria-label="Registration filters"
                    className="flex flex-wrap gap-2"
                >
                    {filters.map((filter) => {
                        const count =
                            filter.value === 'all'
                                ? Object.values(statusCounts).reduce(
                                      (total, value) => total + value,
                                      0,
                                  )
                                : (statusCounts[filter.value] ?? 0);

                        return (
                            <Button
                                key={filter.value}
                                asChild
                                variant={
                                    activeStatus === filter.value
                                        ? 'default'
                                        : 'outline'
                                }
                                size="sm"
                            >
                                <Link
                                    href={registrationsIndex.url(event.id, {
                                        query:
                                            filter.value === 'all'
                                                ? {}
                                                : { status: filter.value },
                                    })}
                                >
                                    {filter.label} ({count})
                                </Link>
                            </Button>
                        );
                    })}
                </nav>

                {registrations.data.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-10 text-center">
                        <p className="font-medium">No registrations found</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Registrations will appear here when attendees sign
                            up.
                        </p>
                    </div>
                ) : (
                    <section
                        aria-label="Attendee registrations"
                        className="grid gap-4"
                    >
                        {registrations.data.map((registration) => (
                            <article
                                key={registration.id}
                                className="space-y-4 rounded-xl border p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-4">
                                    <div className="space-y-1">
                                        <h2 className="font-semibold">
                                            {registration.name}
                                        </h2>
                                        <a
                                            href={`mailto:${registration.email}`}
                                            className="text-sm text-muted-foreground hover:text-foreground"
                                        >
                                            {registration.email}
                                        </a>
                                        <p className="text-xs text-muted-foreground">
                                            Registered{' '}
                                            {formatDate(
                                                registration.registered_at,
                                            )}
                                        </p>
                                    </div>
                                    <span className="rounded-full border px-3 py-1 text-sm capitalize">
                                        {registration.status}
                                    </span>
                                </div>

                                {(registration.answers.length > 0 ||
                                    registration.history.length > 0) && (
                                    <details className="rounded-lg bg-muted/40 p-3">
                                        <summary className="cursor-pointer text-sm font-medium">
                                            View answers and status history
                                        </summary>
                                        <div className="grid gap-4 pt-3 sm:grid-cols-2">
                                            {registration.answers.length >
                                                0 && (
                                                <dl className="grid gap-2">
                                                    {registration.answers.map(
                                                        (answer) => (
                                                            <div
                                                                key={
                                                                    answer.question
                                                                }
                                                            >
                                                                <dt className="text-xs text-muted-foreground">
                                                                    {
                                                                        answer.question
                                                                    }
                                                                </dt>
                                                                <dd className="text-sm">
                                                                    {answer.answer ||
                                                                        '—'}
                                                                </dd>
                                                            </div>
                                                        ),
                                                    )}
                                                </dl>
                                            )}
                                            <ol className="grid content-start gap-2">
                                                {registration.history.map(
                                                    (entry, index) => (
                                                        <li
                                                            key={`${entry.changed_at ?? 'status'}-${index}`}
                                                            className="text-sm"
                                                        >
                                                            <span className="font-medium capitalize">
                                                                {entry.status}
                                                            </span>
                                                            {entry.note && (
                                                                <span className="text-muted-foreground">
                                                                    {' '}
                                                                    ·{' '}
                                                                    {entry.note}
                                                                </span>
                                                            )}
                                                            <p className="text-xs text-muted-foreground">
                                                                {formatDate(
                                                                    entry.changed_at ??
                                                                        null,
                                                                )}
                                                            </p>
                                                        </li>
                                                    ),
                                                )}
                                            </ol>
                                        </div>
                                    </details>
                                )}

                                <div className="flex flex-wrap gap-2 border-t pt-4">
                                    {registration.status === 'pending' && (
                                        <>
                                            <Button
                                                size="sm"
                                                onClick={() =>
                                                    postAction(
                                                        approveRegistration.url(
                                                            {
                                                                event: event.id,
                                                                registration:
                                                                    registration.id,
                                                            },
                                                        ),
                                                    )
                                                }
                                            >
                                                Approve
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    postAction(
                                                        rejectRegistration.url({
                                                            event: event.id,
                                                            registration:
                                                                registration.id,
                                                        }),
                                                    )
                                                }
                                            >
                                                Reject
                                            </Button>
                                        </>
                                    )}
                                    {registration.status === 'waitlisted' && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                postAction(
                                                    rejectRegistration.url({
                                                        event: event.id,
                                                        registration:
                                                            registration.id,
                                                    }),
                                                )
                                            }
                                        >
                                            Remove from waitlist
                                        </Button>
                                    )}
                                    {[
                                        'pending',
                                        'confirmed',
                                        'waitlisted',
                                    ].includes(registration.status) && (
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                                postAction(
                                                    cancelRegistration.url({
                                                        event: event.id,
                                                        registration:
                                                            registration.id,
                                                    }),
                                                )
                                            }
                                        >
                                            Cancel registration
                                        </Button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </section>
                )}

                {registrations.links.length > 3 && (
                    <nav
                        aria-label="Registration pages"
                        className="flex flex-wrap justify-center gap-2 pt-4"
                    >
                        {registrations.links.map((link, index) => (
                            <Button
                                key={`${link.label}-${index}`}
                                asChild
                                size="sm"
                                variant={link.active ? 'default' : 'outline'}
                                disabled={!link.url}
                            >
                                <Link href={link.url ?? '#'}>
                                    {link.label
                                        .replace(/<[^>]*>/g, '')
                                        .replace('&laquo;', '«')
                                        .replace('&raquo;', '»')}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                )}
            </main>
        </>
    );
}
