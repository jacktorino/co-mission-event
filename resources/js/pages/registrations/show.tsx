import { Form, Head } from '@inertiajs/react';
import { Download } from 'lucide-react';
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

type AttendeeCommunication = {
    id: number;
    kind: string;
    subject: string;
    body: string;
    sent_at: string;
};

type TicketOrderDetails = {
    order_number: string;
    ticket_name: string;
    ticket_category: string;
    price_cents: number;
    discount_cents: number;
    total_cents: number;
    currency: string;
    status: string;
    payment_method: string | null;
    payment_status: string | null;
    payment_instructions: string | null;
    payment_qr_url: string | null;
};

type AttendeeVenue = {
    id: number;
    name: string;
    type: 'physical' | 'online' | 'hybrid';
    address: string | null;
    capacity: number | null;
    seating_arrangement: string | null;
    facilities: string[];
    map_url: string | null;
    map_image_url: string | null;
    meeting_url: string | null;
};

type SessionOption = {
    id: number;
    title: string;
    description: string | null;
    day_date: string;
    track: string | null;
    starts_at: string;
    ends_at: string;
    capacity: number | null;
    registered_count: number;
    is_selected: boolean;
    is_available: boolean;
    venue: AttendeeVenue | null;
    speakers: Array<{
        id: number | null;
        name: string;
        affiliation: string | null;
        biography: string | null;
        photo_url: string | null;
    }>;
};

type RegistrationDetails = {
    id: number;
    event_title: string;
    certificate_url: string | null;
    name: string;
    status: string;
    timezone: string;
    registered_at: string | null;
    qr_code_url: string;
    can_cancel: boolean;
    cancel_url: string;
    ticket_order: TicketOrderDetails | null;
    venues: AttendeeVenue[];
    session_options: SessionOption[];
    session_update_url: string | null;
    session_selection_message: string | null;
    answers: RegistrationAnswer[];
    history: RegistrationHistoryEntry[];
    communications: AttendeeCommunication[];
};

function formatPrice(amountCents: number, currency: string): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency,
    }).format(amountCents / 100);
}

function formatDate(value: string | null): string {
    if (value === null) {
        return 'Unknown date';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
    }).format(new Date(value));
}

function formatEventDate(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
        timeZone: timezone,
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

                {registration.certificate_url && (
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 p-5">
                        <div>
                            <h2 className="font-semibold">
                                Your attendance certificate is ready
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Open the certificate to print it or share its
                                verification page.
                            </p>
                        </div>
                        <Button asChild>
                            <a href={registration.certificate_url}>
                                View certificate
                            </a>
                        </Button>
                    </section>
                )}

                {registration.venues.length > 0 && (
                    <section className="space-y-4 rounded-xl border p-5">
                        <h2 className="font-semibold">Event locations</h2>
                        <div className="grid gap-3">
                            {registration.venues.map((venue) => (
                                <article
                                    key={venue.id}
                                    className="space-y-2 rounded-lg bg-muted/40 p-4"
                                >
                                    <h3 className="font-medium">
                                        {venue.name}
                                    </h3>
                                    {venue.address && (
                                        <p className="text-sm">
                                            {venue.address}
                                        </p>
                                    )}
                                    {venue.seating_arrangement && (
                                        <p className="text-sm text-muted-foreground">
                                            Seating: {venue.seating_arrangement}
                                        </p>
                                    )}
                                    {venue.facilities.length > 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            Facilities:{' '}
                                            {venue.facilities.join(', ')}
                                        </p>
                                    )}
                                    {venue.meeting_url && (
                                        <a
                                            href={venue.meeting_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="block text-sm font-medium text-primary hover:underline"
                                        >
                                            Join online meeting
                                        </a>
                                    )}
                                    {venue.map_url && (
                                        <a
                                            href={venue.map_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="block text-sm font-medium text-primary hover:underline"
                                        >
                                            View map
                                        </a>
                                    )}
                                    {venue.map_image_url && (
                                        <img
                                            src={venue.map_image_url}
                                            alt={`${venue.name} map`}
                                            className="max-h-56 w-full rounded-lg border object-contain"
                                        />
                                    )}
                                </article>
                            ))}
                        </div>
                    </section>
                )}

                {registration.session_options.length > 0 && (
                    <section className="space-y-4 rounded-xl border p-5">
                        <div>
                            <h2 className="font-semibold">Agenda sessions</h2>
                            <p className="text-sm text-muted-foreground">
                                Times are shown in {registration.timezone}.
                            </p>
                        </div>
                        {registration.session_selection_message && (
                            <p className="text-sm text-muted-foreground">
                                {registration.session_selection_message}
                            </p>
                        )}
                        {registration.session_update_url ? (
                            <Form
                                action={registration.session_update_url}
                                method="post"
                                className="grid gap-3"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        {registration.session_options.map(
                                            (session) => (
                                                <label
                                                    key={session.id}
                                                    className="flex items-start gap-3 rounded-lg border p-3"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        name="session_ids[]"
                                                        value={session.id}
                                                        defaultChecked={
                                                            session.is_selected
                                                        }
                                                        disabled={
                                                            !session.is_available &&
                                                            !session.is_selected
                                                        }
                                                        className="mt-1 accent-green-700"
                                                    />
                                                    <span className="grid gap-1 text-sm">
                                                        <span className="font-medium">
                                                            {session.title}
                                                            {session.track &&
                                                                ` · ${session.track}`}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {formatEventDate(
                                                                session.starts_at,
                                                                registration.timezone,
                                                            )}{' '}
                                                            –{' '}
                                                            {new Intl.DateTimeFormat(
                                                                undefined,
                                                                {
                                                                    timeStyle:
                                                                        'short',
                                                                    hour12: true,
                                                                    timeZone:
                                                                        registration.timezone,
                                                                },
                                                            ).format(
                                                                new Date(
                                                                    session.ends_at,
                                                                ),
                                                            )}
                                                        </span>
                                                        {session.description && (
                                                            <span className="text-muted-foreground">
                                                                {
                                                                    session.description
                                                                }
                                                            </span>
                                                        )}
                                                        {session.venue && (
                                                            <span className="grid gap-1">
                                                                <span className="font-medium">
                                                                    Venue:{' '}
                                                                    {
                                                                        session
                                                                            .venue
                                                                            .name
                                                                    }
                                                                </span>
                                                                {session.venue
                                                                    .address && (
                                                                    <span className="text-muted-foreground">
                                                                        {
                                                                            session
                                                                                .venue
                                                                                .address
                                                                        }
                                                                    </span>
                                                                )}
                                                                {session.venue
                                                                    .meeting_url && (
                                                                    <a
                                                                        href={
                                                                            session
                                                                                .venue
                                                                                .meeting_url
                                                                        }
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="font-medium text-primary hover:underline"
                                                                    >
                                                                        Join
                                                                        online
                                                                        session
                                                                    </a>
                                                                )}
                                                                {session.venue
                                                                    .map_url && (
                                                                    <a
                                                                        href={
                                                                            session
                                                                                .venue
                                                                                .map_url
                                                                        }
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="font-medium text-primary hover:underline"
                                                                    >
                                                                        View
                                                                        venue
                                                                        map
                                                                    </a>
                                                                )}
                                                            </span>
                                                        )}
                                                        {session.speakers.map(
                                                            (
                                                                speaker,
                                                                index,
                                                            ) => (
                                                                <div
                                                                    key={`${speaker.id ?? speaker.name}-${index}`}
                                                                    className="flex items-start gap-3 text-muted-foreground"
                                                                >
                                                                    {speaker.photo_url && (
                                                                        <img
                                                                            src={
                                                                                speaker.photo_url
                                                                            }
                                                                            alt={`${speaker.name} profile`}
                                                                            className="size-10 shrink-0 rounded-full object-cover"
                                                                        />
                                                                    )}
                                                                    <span>
                                                                        <span className="block font-medium text-foreground">
                                                                            {
                                                                                speaker.name
                                                                            }
                                                                        </span>
                                                                        {speaker.affiliation &&
                                                                            ` · ${speaker.affiliation}`}
                                                                        {speaker.biography && (
                                                                            <span className="mt-1 block">
                                                                                {
                                                                                    speaker.biography
                                                                                }
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                </div>
                                                            ),
                                                        )}
                                                        {!session.is_available &&
                                                            !session.is_selected && (
                                                                <span className="text-destructive">
                                                                    Session full
                                                                </span>
                                                            )}
                                                    </span>
                                                </label>
                                            ),
                                        )}
                                        {errors.session_ids && (
                                            <p className="text-sm text-destructive">
                                                {errors.session_ids}
                                            </p>
                                        )}
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="sm:justify-self-start"
                                        >
                                            {processing
                                                ? 'Saving…'
                                                : 'Update session choices'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        ) : (
                            <ul className="grid gap-3">
                                {registration.session_options
                                    .filter((session) => session.is_selected)
                                    .map((session) => (
                                        <li
                                            key={session.id}
                                            className="rounded-lg border p-3 text-sm"
                                        >
                                            <p className="font-medium">
                                                {session.title}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {formatEventDate(
                                                    session.starts_at,
                                                    registration.timezone,
                                                )}
                                            </p>
                                            {session.venue?.meeting_url && (
                                                <a
                                                    href={
                                                        session.venue
                                                            .meeting_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="mt-2 inline-block font-medium text-primary hover:underline"
                                                >
                                                    Join online session
                                                </a>
                                            )}
                                        </li>
                                    ))}
                            </ul>
                        )}
                    </section>
                )}

                <section className="flex flex-col items-center gap-4 rounded-xl border p-5 text-center sm:flex-row sm:gap-5 sm:text-left">
                    <div className="flex shrink-0 flex-col items-center gap-3">
                        <img
                            src={registration.qr_code_url}
                            alt={`Unique check-in QR code for ${registration.name}`}
                            className="size-40 rounded-lg border bg-white p-2 sm:size-44"
                        />
                        <Button asChild variant="outline" size="sm">
                            <a
                                href={registration.qr_code_url}
                                download={`registration-${registration.id}-ticket.svg`}
                            >
                                <Download aria-hidden="true" />
                                Download QR code
                            </a>
                        </Button>
                    </div>
                    <div className="space-y-1">
                        <h2 className="font-semibold">Digital ticket</h2>
                        <p className="text-sm text-muted-foreground">
                            Show this unique QR code at the event entrance.
                            Check-in is available after your registration is
                            confirmed and any required payment is verified.
                        </p>
                    </div>
                </section>

                {registration.ticket_order && (
                    <section className="space-y-4 rounded-xl border p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2 className="font-semibold">Ticket order</h2>
                                <p className="text-sm text-muted-foreground">
                                    {registration.ticket_order.order_number} ·{' '}
                                    {registration.ticket_order.ticket_name}
                                </p>
                            </div>
                            <span className="rounded-full border px-3 py-1 text-sm capitalize">
                                {registration.ticket_order.status.replaceAll(
                                    '_',
                                    ' ',
                                )}
                            </span>
                        </div>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-muted-foreground">
                                    Ticket price
                                </dt>
                                <dd>
                                    {formatPrice(
                                        registration.ticket_order.price_cents,
                                        registration.ticket_order.currency,
                                    )}
                                </dd>
                            </div>
                            {registration.ticket_order.discount_cents > 0 && (
                                <div>
                                    <dt className="text-muted-foreground">
                                        Discount
                                    </dt>
                                    <dd>
                                        −
                                        {formatPrice(
                                            registration.ticket_order
                                                .discount_cents,
                                            registration.ticket_order.currency,
                                        )}
                                    </dd>
                                </div>
                            )}
                            <div>
                                <dt className="text-muted-foreground">Total</dt>
                                <dd className="font-semibold">
                                    {formatPrice(
                                        registration.ticket_order.total_cents,
                                        registration.ticket_order.currency,
                                    )}
                                </dd>
                            </div>
                            {registration.ticket_order.payment_method && (
                                <div>
                                    <dt className="text-muted-foreground">
                                        Payment method
                                    </dt>
                                    <dd className="capitalize">
                                        {
                                            registration.ticket_order
                                                .payment_method
                                        }
                                        {' · '}
                                        {
                                            registration.ticket_order
                                                .payment_status
                                        }
                                    </dd>
                                </div>
                            )}
                        </dl>
                        {registration.ticket_order.status ===
                            'pending_payment' && (
                            <p className="text-sm text-muted-foreground">
                                The organizer will verify your submitted payment
                                proof. Your ticket is reserved while payment is
                                pending.
                            </p>
                        )}
                        {registration.ticket_order.status === 'paid' &&
                            registration.ticket_order.total_cents > 0 && (
                                <p className="text-sm text-muted-foreground">
                                    Cancelling this registration does not
                                    automatically refund a paid ticket. Contact
                                    the organizer to request a manual refund.
                                </p>
                            )}
                        {registration.ticket_order.payment_instructions && (
                            <p className="text-sm whitespace-pre-line">
                                {registration.ticket_order.payment_instructions}
                            </p>
                        )}
                        {registration.ticket_order.payment_qr_url && (
                            <img
                                src={registration.ticket_order.payment_qr_url}
                                alt="Event payment QR code"
                                className="max-h-64 w-fit rounded-lg border bg-white p-2"
                            />
                        )}
                    </section>
                )}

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

                {registration.communications.length > 0 && (
                    <section className="space-y-4 rounded-xl border p-5">
                        <h2 className="font-semibold">
                            Notifications &amp; communication
                        </h2>
                        <ol className="grid gap-4">
                            {registration.communications.map(
                                (communication) => (
                                    <li
                                        key={communication.id}
                                        className="space-y-1 border-l-2 border-primary/30 pl-4"
                                    >
                                        <p className="font-medium">
                                            {communication.subject}
                                        </p>
                                        <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                                            {communication.body}
                                        </p>
                                        <time className="text-xs text-muted-foreground">
                                            {formatDate(communication.sent_at)}
                                        </time>
                                    </li>
                                ),
                            )}
                        </ol>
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
