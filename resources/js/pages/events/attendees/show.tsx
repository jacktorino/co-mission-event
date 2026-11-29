import { type FormEvent } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    checkIn as checkInAttendee,
    index as attendeesIndex,
    undoCheckIn as undoCheckInAttendee,
} from '@/actions/App/Http/Controllers/EventAttendeeController';
import { store as sendAttendeeMessage } from '@/actions/App/Http/Controllers/AttendeeCommunicationController';
import { index as registrationsIndex } from '@/actions/App/Http/Controllers/EventRegistrationController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type HistoryEntry = {
    status: string;
    changed_at?: string | null;
    note?: string | null;
};

type Communication = {
    id: number;
    kind: string;
    recipient_email: string;
    subject: string;
    body: string;
    sent_at: string;
    sent_by: string;
};

function formatDate(value: string | null): string {
    if (value === null) {
        return '—';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
    }).format(new Date(value));
}

export default function AttendeeProfile({
    event,
    attendee,
    communications,
}: {
    event: { id: number; title: string };
    attendee: {
        id: number;
        name: string;
        email: string;
        status: string;
        registered_at: string | null;
        checked_in_at: string | null;
        answers: Array<{ question: string; answer: string }>;
        history: HistoryEntry[];
    };
    communications: Communication[];
}) {
    const messageForm = useForm({ subject: '', message: '' });

    function sendMessage(submission: FormEvent<HTMLFormElement>) {
        submission.preventDefault();
        messageForm.post(
            sendAttendeeMessage.url({
                event: event.id,
                registration: attendee.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => messageForm.reset(),
            },
        );
    }

    return (
        <>
            <Head title={`${attendee.name} - Attendees`} />
            <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-2">
                        <Link
                            href={attendeesIndex.url(event.id)}
                            className="text-sm text-muted-foreground hover:text-foreground"
                        >
                            Back to attendees
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                {attendee.name}
                            </h1>
                            <a
                                href={`mailto:${attendee.email}`}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                {attendee.email}
                            </a>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {event.title}
                            </p>
                        </div>
                    </div>
                    <Button asChild variant="outline">
                        <Link href={registrationsIndex.url(event.id)}>
                            Registration management
                        </Link>
                    </Button>
                </header>

                <section className="grid gap-4 sm:grid-cols-2">
                    <article className="space-y-2 rounded-xl border p-5">
                        <h2 className="font-semibold">Registration status</h2>
                        <p className="capitalize">{attendee.status}</p>
                        <p className="text-sm text-muted-foreground">
                            Registered {formatDate(attendee.registered_at)}
                        </p>
                    </article>
                    <article className="space-y-3 rounded-xl border p-5">
                        <h2 className="font-semibold">Attendance status</h2>
                        <p>
                            {attendee.checked_in_at
                                ? `Attended · ${formatDate(attendee.checked_in_at)}`
                                : 'Not checked in'}
                        </p>
                        {attendee.checked_in_at ? (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                    router.delete(
                                        undoCheckInAttendee.url({
                                            event: event.id,
                                            registration: attendee.id,
                                        }),
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Clear attendance
                            </Button>
                        ) : (
                            <Button
                                size="sm"
                                disabled={attendee.status !== 'confirmed'}
                                onClick={() =>
                                    router.post(
                                        checkInAttendee.url({
                                            event: event.id,
                                            registration: attendee.id,
                                        }),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Mark attended
                            </Button>
                        )}
                        {attendee.status !== 'confirmed' && (
                            <p className="text-xs text-muted-foreground">
                                Only confirmed attendees can be marked as
                                attended.
                            </p>
                        )}
                    </article>
                </section>

                <section className="grid gap-6 lg:grid-cols-2">
                    <article className="space-y-4 rounded-xl border p-5">
                        <div>
                            <h2 className="font-semibold">
                                Registration profile
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Attendee responses and status history.
                            </p>
                        </div>
                        {attendee.answers.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                No custom answers were recorded.
                            </p>
                        ) : (
                            <dl className="grid gap-3">
                                {attendee.answers.map((answer) => (
                                    <div key={answer.question}>
                                        <dt className="text-xs text-muted-foreground">
                                            {answer.question}
                                        </dt>
                                        <dd className="text-sm">
                                            {answer.answer || '—'}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                        {attendee.history.length > 0 && (
                            <ol className="grid gap-3 border-t pt-4">
                                {attendee.history.map((entry, index) => (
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
                                                · {entry.note}
                                            </span>
                                        )}
                                        <p className="text-xs text-muted-foreground">
                                            {formatDate(
                                                entry.changed_at ?? null,
                                            )}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </article>

                    <form
                        onSubmit={sendMessage}
                        className="space-y-4 rounded-xl border p-5"
                    >
                        <div>
                            <h2 className="font-semibold">Send an email</h2>
                            <p className="text-sm text-muted-foreground">
                                The sent message will appear in communication
                                history.
                            </p>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="subject">Subject</Label>
                            <Input
                                id="subject"
                                value={messageForm.data.subject}
                                onChange={(submission) =>
                                    messageForm.setData(
                                        'subject',
                                        submission.target.value,
                                    )
                                }
                                maxLength={150}
                                required
                            />
                            {messageForm.errors.subject && (
                                <p className="text-sm text-destructive">
                                    {messageForm.errors.subject}
                                </p>
                            )}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="message">Message</Label>
                            <textarea
                                id="message"
                                rows={6}
                                value={messageForm.data.message}
                                onChange={(submission) =>
                                    messageForm.setData(
                                        'message',
                                        submission.target.value,
                                    )
                                }
                                maxLength={5000}
                                required
                                className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                            />
                            {messageForm.errors.message && (
                                <p className="text-sm text-destructive">
                                    {messageForm.errors.message}
                                </p>
                            )}
                        </div>
                        <Button type="submit" disabled={messageForm.processing}>
                            {messageForm.processing ? 'Sending…' : 'Send email'}
                        </Button>
                    </form>
                </section>

                <section className="space-y-4 rounded-xl border p-5">
                    <div>
                        <h2 className="font-semibold">Communication history</h2>
                        <p className="text-sm text-muted-foreground">
                            Status notification emails and messages sent by
                            organizers.
                        </p>
                    </div>
                    {communications.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No communications have been sent.
                        </p>
                    ) : (
                        <ol className="divide-y">
                            {communications.map((communication) => (
                                <li
                                    key={communication.id}
                                    className="grid gap-1 py-4 first:pt-0 last:pb-0"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="font-medium">
                                            {communication.subject}
                                        </p>
                                        <span className="text-xs text-muted-foreground">
                                            {formatDate(communication.sent_at)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        To {communication.recipient_email} ·{' '}
                                        {communication.sent_by}
                                    </p>
                                    <p className="text-sm whitespace-pre-wrap">
                                        {communication.body}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
            </main>
        </>
    );
}
