import { useState } from 'react';
import { Form, Head } from '@inertiajs/react';
import { store as registerForEvent } from '@/actions/App/Http/Controllers/RegistrationController';
import { EventCountdown } from '@/components/event-countdown';
import type { RegistrationQuestion } from '@/components/registration-question-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type PublicVenue = {
    id: number;
    name: string;
    type: 'physical' | 'online' | 'hybrid';
    address: string | null;
    capacity: number | null;
    seating_arrangement: string | null;
    facilities: string[];
    map_url: string | null;
    map_image_url: string | null;
};

type PublicEvent = {
    slug: string;
    title: string;
    organization_name: string | null;
    description: string | null;
    venue: string | null;
    venues: PublicVenue[];
    starts_at: string;
    ends_at: string | null;
    timezone: string;
    capacity: number | null;
    registration_count: number;
    registration_open: boolean;
    event_full: boolean;
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    sessions: Array<{
        id: number;
        title: string;
        description: string | null;
        day_date: string;
        track: string | null;
        starts_at: string;
        ends_at: string;
        capacity: number | null;
        registered_count: number;
        is_available: boolean;
        venue: PublicVenue | null;
        speakers: Array<{
            id: number | null;
            name: string;
            affiliation: string | null;
            biography: string | null;
            photo_url: string | null;
        }>;
    }>;
    ticket_types: Array<{
        id: number;
        name: string;
        category: string;
        description: string | null;
        price_cents: number;
        quantity_limit: number | null;
        available_quantity: number | null;
        sales_starts_at: string | null;
        sales_ends_at: string | null;
        is_available: boolean;
    }>;
    payment_instructions: string | null;
    payment_qr_url: string | null;
    event_type: string | null;
    category: string | null;
    banner_url: string | null;
    gallery_urls: string[];
};

function formatPrice(priceCents: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(priceCents / 100);
}

function formatEventDate(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: timezone,
    }).format(new Date(value));
}

function formatDay(value: string): string {
    const [year, month, day] = value.split('-').map(Number);

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
}

function sessionsOverlap(
    first: PublicEvent['sessions'][number],
    second: PublicEvent['sessions'][number],
): boolean {
    return (
        new Date(first.starts_at) < new Date(second.ends_at) &&
        new Date(first.ends_at) > new Date(second.starts_at)
    );
}

export default function PublicEvent({ event }: { event: PublicEvent }) {
    const firstAvailableTicket = event.ticket_types.find(
        (ticket) => ticket.is_available,
    );
    const [selectedTicketId, setSelectedTicketId] = useState(
        firstAvailableTicket?.id.toString() ?? '',
    );
    const [selectedSessionIds, setSelectedSessionIds] = useState<number[]>([]);
    const [sessionSelectionError, setSessionSelectionError] = useState<
        string | null
    >(null);
    const selectedTicket = event.ticket_types.find(
        (ticket) => ticket.id.toString() === selectedTicketId,
    );
    const sessionsByDay = event.sessions.reduce<
        Record<string, PublicEvent['sessions']>
    >((groupedSessions, session) => {
        groupedSessions[session.day_date] ??= [];
        groupedSessions[session.day_date].push(session);

        return groupedSessions;
    }, {});

    function toggleSession(
        session: PublicEvent['sessions'][number],
        checked: boolean,
    ): void {
        setSessionSelectionError(null);

        if (!checked) {
            setSelectedSessionIds((selectedIds) =>
                selectedIds.filter((id) => id !== session.id),
            );

            return;
        }

        const conflictingSession = event.sessions.find(
            (selectedSession) =>
                selectedSessionIds.includes(selectedSession.id) &&
                sessionsOverlap(session, selectedSession),
        );

        if (conflictingSession !== undefined) {
            setSessionSelectionError(
                `That time overlaps with ${conflictingSession.title}.`,
            );

            return;
        }

        setSelectedSessionIds((selectedIds) => [...selectedIds, session.id]);
    }

    return (
        <>
            <Head title={event.title} />
            <main className="mx-auto min-h-screen w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
                {event.banner_url ? (
                    <img
                        src={event.banner_url}
                        alt={`${event.title} banner`}
                        className="max-h-[32rem] w-full rounded-2xl object-cover"
                    />
                ) : (
                    <div className="flex min-h-56 items-end rounded-2xl bg-green-900 p-8 text-white sm:min-h-80">
                        <p className="text-sm font-semibold tracking-wide uppercase">
                            {event.category ?? 'Event'}
                        </p>
                    </div>
                )}

                <article className="space-y-6">
                    <header className="space-y-2">
                        {event.organization_name && (
                            <p className="text-sm font-medium text-muted-foreground">
                                {event.organization_name}
                            </p>
                        )}
                        <p className="text-sm font-medium text-primary">
                            {event.event_type ?? event.category ?? 'Event'}
                        </p>
                        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                            {event.title}
                        </h1>
                    </header>

                    <dl className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
                        <div>
                            <dt className="text-sm text-muted-foreground">
                                Starts
                            </dt>
                            <dd className="font-medium">
                                {formatEventDate(
                                    event.starts_at,
                                    event.timezone,
                                )}
                            </dd>
                        </div>
                        {event.ends_at && (
                            <div>
                                <dt className="text-sm text-muted-foreground">
                                    Ends
                                </dt>
                                <dd className="font-medium">
                                    {formatEventDate(
                                        event.ends_at,
                                        event.timezone,
                                    )}
                                </dd>
                            </div>
                        )}
                        {event.venue && (
                            <div>
                                <dt className="text-sm text-muted-foreground">
                                    Location
                                </dt>
                                <dd className="font-medium">{event.venue}</dd>
                            </div>
                        )}
                        {event.capacity && (
                            <div>
                                <dt className="text-sm text-muted-foreground">
                                    Capacity
                                </dt>
                                <dd className="font-medium">
                                    {event.capacity} attendees
                                </dd>
                            </div>
                        )}
                    </dl>

                    {event.venues.length > 0 && (
                        <section
                            aria-label="Event locations"
                            className="space-y-4 rounded-xl border p-5"
                        >
                            <h2 className="text-xl font-semibold">
                                Event locations
                            </h2>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {event.venues.map((venue) => (
                                    <article
                                        key={venue.id}
                                        className="space-y-2 rounded-lg bg-muted/40 p-4"
                                    >
                                        <h3 className="font-medium">
                                            {venue.name}
                                        </h3>
                                        <p className="text-sm text-muted-foreground capitalize">
                                            {venue.type}
                                            {venue.capacity !== null
                                                ? ` · capacity ${venue.capacity}`
                                                : ''}
                                        </p>
                                        {venue.address && (
                                            <p className="text-sm">
                                                {venue.address}
                                            </p>
                                        )}
                                        {venue.seating_arrangement && (
                                            <p className="text-sm text-muted-foreground">
                                                Seating:{' '}
                                                {venue.seating_arrangement}
                                            </p>
                                        )}
                                        {venue.facilities.length > 0 && (
                                            <p className="text-sm text-muted-foreground">
                                                Facilities:{' '}
                                                {venue.facilities.join(', ')}
                                            </p>
                                        )}
                                        {venue.map_url && (
                                            <a
                                                href={venue.map_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-block text-sm font-medium text-primary hover:underline"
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

                    <EventCountdown
                        startsAt={event.starts_at}
                        endsAt={event.ends_at}
                        className="rounded-xl bg-green-50 p-4 text-base dark:bg-green-950/40"
                    />

                    {event.sessions.length > 0 && (
                        <section
                            aria-label="Event agenda"
                            className="space-y-4 rounded-xl border p-5"
                        >
                            <div>
                                <h2 className="text-xl font-semibold">
                                    Schedule &amp; agenda
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Times are shown in {event.timezone}.
                                </p>
                            </div>
                            {Object.entries(sessionsByDay).map(
                                ([day, sessions]) => (
                                    <div key={day} className="space-y-3">
                                        <h3 className="font-semibold">
                                            {formatDay(day)}
                                        </h3>
                                        <div className="grid gap-3">
                                            {sessions.map((session) => (
                                                <article
                                                    key={session.id}
                                                    className="space-y-2 rounded-lg bg-muted/40 p-4"
                                                >
                                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                                        <div>
                                                            <h4 className="font-medium">
                                                                {session.title}
                                                            </h4>
                                                            <p className="text-sm text-muted-foreground">
                                                                {formatEventDate(
                                                                    session.starts_at,
                                                                    event.timezone,
                                                                )}{' '}
                                                                –{' '}
                                                                {new Intl.DateTimeFormat(
                                                                    undefined,
                                                                    {
                                                                        timeStyle:
                                                                            'short',
                                                                        timeZone:
                                                                            event.timezone,
                                                                    },
                                                                ).format(
                                                                    new Date(
                                                                        session.ends_at,
                                                                    ),
                                                                )}
                                                            </p>
                                                        </div>
                                                        {session.track && (
                                                            <span className="rounded-full border px-3 py-1 text-xs">
                                                                {session.track}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {session.description && (
                                                        <p className="text-sm text-muted-foreground">
                                                            {
                                                                session.description
                                                            }
                                                        </p>
                                                    )}
                                                    {session.venue && (
                                                        <p className="text-sm">
                                                            <span className="font-medium">
                                                                Venue:
                                                            </span>{' '}
                                                            {session.venue.name}
                                                            {session.venue
                                                                .address
                                                                ? ` · ${session.venue.address}`
                                                                : ''}
                                                        </p>
                                                    )}
                                                    {session.speakers.length >
                                                        0 && (
                                                        <ul className="grid gap-3 sm:grid-cols-2">
                                                            {session.speakers.map(
                                                                (
                                                                    speaker,
                                                                    index,
                                                                ) => (
                                                                    <li
                                                                        key={`${speaker.id ?? speaker.name}-${index}`}
                                                                        className="flex items-start gap-3 rounded-lg bg-muted/40 p-3"
                                                                    >
                                                                        {speaker.photo_url && (
                                                                            <img
                                                                                src={
                                                                                    speaker.photo_url
                                                                                }
                                                                                alt={`${speaker.name} profile`}
                                                                                className="size-12 shrink-0 rounded-full object-cover"
                                                                            />
                                                                        )}
                                                                        <div className="min-w-0">
                                                                            <p className="font-medium">
                                                                                {
                                                                                    speaker.name
                                                                                }
                                                                            </p>
                                                                            {speaker.affiliation && (
                                                                                <p className="text-sm text-muted-foreground">
                                                                                    {
                                                                                        speaker.affiliation
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                            {speaker.biography && (
                                                                                <p className="mt-1 text-sm whitespace-pre-wrap text-muted-foreground">
                                                                                    {
                                                                                        speaker.biography
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </li>
                                                                ),
                                                            )}
                                                        </ul>
                                                    )}
                                                    {session.capacity !==
                                                        null && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {Math.max(
                                                                0,
                                                                session.capacity -
                                                                    session.registered_count,
                                                            )}{' '}
                                                            of{' '}
                                                            {session.capacity}{' '}
                                                            seats available
                                                        </p>
                                                    )}
                                                </article>
                                            ))}
                                        </div>
                                    </div>
                                ),
                            )}
                        </section>
                    )}

                    <section
                        aria-label="Event registration"
                        className="space-y-5 rounded-xl border p-5"
                    >
                        <div>
                            <h2 className="text-xl font-semibold">
                                Register for this event
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {event.ticket_types.length > 0
                                    ? `${event.ticket_types.length} ticket option${event.ticket_types.length === 1 ? '' : 's'} available. One ticket per registration.`
                                    : event.capacity === null
                                      ? 'Registration is free and open to everyone.'
                                      : `${event.registration_count} of ${event.capacity} places are reserved.`}
                            </p>
                            {event.capacity !== null &&
                                event.registration_count >= event.capacity && (
                                    <p className="mt-2 text-sm font-medium text-amber-700 dark:text-amber-300">
                                        This event is full. You can still join
                                        the waitlist.
                                    </p>
                                )}
                        </div>

                        {event.registration_open ? (
                            <Form
                                action={registerForEvent.url({
                                    event: { slug: event.slug },
                                })}
                                method="post"
                                disableWhileProcessing
                                className="grid gap-4 sm:grid-cols-2"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        {event.ticket_types.length > 0 && (
                                            <div className="grid gap-2 sm:col-span-2">
                                                <Label htmlFor="ticket-type">
                                                    Ticket
                                                </Label>
                                                <select
                                                    id="ticket-type"
                                                    name="ticket_type_id"
                                                    value={selectedTicketId}
                                                    onChange={(change) =>
                                                        setSelectedTicketId(
                                                            change.target.value,
                                                        )
                                                    }
                                                    required
                                                    className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                >
                                                    <option value="" disabled>
                                                        Select a ticket
                                                    </option>
                                                    {event.ticket_types.map(
                                                        (ticket) => (
                                                            <option
                                                                key={ticket.id}
                                                                value={
                                                                    ticket.id
                                                                }
                                                                disabled={
                                                                    !ticket.is_available
                                                                }
                                                            >
                                                                {ticket.name} ·{' '}
                                                                {formatPrice(
                                                                    ticket.price_cents,
                                                                )}
                                                                {ticket.available_quantity !==
                                                                    null &&
                                                                    ` · ${ticket.available_quantity} left`}
                                                                {!ticket.is_available &&
                                                                    ' · Unavailable'}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                {selectedTicket?.description && (
                                                    <p className="text-sm text-muted-foreground">
                                                        {
                                                            selectedTicket.description
                                                        }
                                                    </p>
                                                )}
                                                {errors.ticket_type_id && (
                                                    <p className="text-sm text-destructive">
                                                        {errors.ticket_type_id}
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        {selectedTicket !== undefined &&
                                            selectedTicket.price_cents > 0 && (
                                                <div className="grid gap-3 rounded-lg border p-4 sm:col-span-2">
                                                    <div>
                                                        <h3 className="font-semibold">
                                                            Pay before
                                                            registering ·{' '}
                                                            {formatPrice(
                                                                selectedTicket.price_cents,
                                                            )}
                                                        </h3>
                                                        <p className="mt-1 text-sm text-muted-foreground">
                                                            Complete the
                                                            transfer first. Then
                                                            enter the payment
                                                            details and upload
                                                            proof below. The
                                                            organizer must
                                                            verify your payment
                                                            before your ticket
                                                            is confirmed.
                                                        </p>
                                                    </div>
                                                    {event.payment_qr_url && (
                                                        <img
                                                            src={
                                                                event.payment_qr_url
                                                            }
                                                            alt={`${event.title} payment QR code`}
                                                            className="max-h-64 w-fit rounded-lg border bg-white p-2"
                                                        />
                                                    )}
                                                    {event.payment_instructions && (
                                                        <p className="text-sm whitespace-pre-line">
                                                            {
                                                                event.payment_instructions
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                        {event.sessions.length > 0 && (
                                            <fieldset className="grid gap-3 sm:col-span-2">
                                                <legend className="font-medium">
                                                    Choose your sessions
                                                </legend>
                                                {event.event_full ? (
                                                    <p className="text-sm text-muted-foreground">
                                                        Session choices can be
                                                        made after your event
                                                        place is confirmed.
                                                    </p>
                                                ) : (
                                                    <>
                                                        <p className="text-sm text-muted-foreground">
                                                            Sessions are
                                                            optional. You can
                                                            change your choices
                                                            later from your
                                                            private registration
                                                            page.
                                                        </p>
                                                        {event.sessions.map(
                                                            (session) => {
                                                                const isSelected =
                                                                    selectedSessionIds.includes(
                                                                        session.id,
                                                                    );
                                                                const seatsLeft =
                                                                    session.capacity ===
                                                                    null
                                                                        ? null
                                                                        : Math.max(
                                                                              0,
                                                                              session.capacity -
                                                                                  session.registered_count,
                                                                          );

                                                                return (
                                                                    <label
                                                                        key={
                                                                            session.id
                                                                        }
                                                                        className="flex items-start gap-3 rounded-lg border p-3"
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            name="session_ids[]"
                                                                            value={
                                                                                session.id
                                                                            }
                                                                            checked={
                                                                                isSelected
                                                                            }
                                                                            disabled={
                                                                                !session.is_available &&
                                                                                !isSelected
                                                                            }
                                                                            onChange={(
                                                                                change,
                                                                            ) =>
                                                                                toggleSession(
                                                                                    session,
                                                                                    change
                                                                                        .target
                                                                                        .checked,
                                                                                )
                                                                            }
                                                                            className="mt-1 accent-green-700"
                                                                        />
                                                                        <span className="grid gap-1 text-sm">
                                                                            <span className="font-medium">
                                                                                {
                                                                                    session.title
                                                                                }
                                                                                {session.track &&
                                                                                    ` · ${session.track}`}
                                                                            </span>
                                                                            <span className="text-muted-foreground">
                                                                                {formatEventDate(
                                                                                    session.starts_at,
                                                                                    event.timezone,
                                                                                )}{' '}
                                                                                –{' '}
                                                                                {new Intl.DateTimeFormat(
                                                                                    undefined,
                                                                                    {
                                                                                        timeStyle:
                                                                                            'short',
                                                                                        timeZone:
                                                                                            event.timezone,
                                                                                    },
                                                                                ).format(
                                                                                    new Date(
                                                                                        session.ends_at,
                                                                                    ),
                                                                                )}
                                                                            </span>
                                                                            <span className="text-muted-foreground">
                                                                                {session.is_available
                                                                                    ? seatsLeft ===
                                                                                      null
                                                                                        ? 'Open session'
                                                                                        : `${seatsLeft} seats left`
                                                                                    : 'Session full'}
                                                                            </span>
                                                                        </span>
                                                                    </label>
                                                                );
                                                            },
                                                        )}
                                                    </>
                                                )}
                                                {sessionSelectionError && (
                                                    <p className="text-sm text-destructive">
                                                        {sessionSelectionError}
                                                    </p>
                                                )}
                                                {errors.session_ids && (
                                                    <p className="text-sm text-destructive">
                                                        {errors.session_ids}
                                                    </p>
                                                )}
                                            </fieldset>
                                        )}

                                        <div className="grid gap-2">
                                            <Label htmlFor="attendee-name">
                                                Full name
                                            </Label>
                                            <Input
                                                id="attendee-name"
                                                name="name"
                                                autoComplete="name"
                                                maxLength={255}
                                                required
                                            />
                                            {errors.name && (
                                                <p className="text-sm text-destructive">
                                                    {errors.name}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="attendee-email">
                                                Email address
                                            </Label>
                                            <Input
                                                id="attendee-email"
                                                name="email"
                                                type="email"
                                                autoComplete="email"
                                                maxLength={255}
                                                required
                                            />
                                            {errors.email && (
                                                <p className="text-sm text-destructive">
                                                    {errors.email}
                                                </p>
                                            )}
                                        </div>

                                        {event.registration_questions.map(
                                            (question) => (
                                                <div
                                                    key={question.id}
                                                    className="grid gap-2 sm:col-span-2"
                                                >
                                                    <Label
                                                        htmlFor={`answer-${question.id}`}
                                                    >
                                                        {question.label}
                                                        {question.required
                                                            ? ' *'
                                                            : ''}
                                                    </Label>
                                                    {question.type ===
                                                    'long_text' ? (
                                                        <textarea
                                                            id={`answer-${question.id}`}
                                                            name={`answers[${question.id}]`}
                                                            rows={4}
                                                            required={
                                                                question.required
                                                            }
                                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                        />
                                                    ) : question.type ===
                                                      'single_choice' ? (
                                                        <select
                                                            id={`answer-${question.id}`}
                                                            name={`answers[${question.id}]`}
                                                            required={
                                                                question.required
                                                            }
                                                            defaultValue=""
                                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                        >
                                                            <option value="">
                                                                Select an answer
                                                            </option>
                                                            {(
                                                                question.options ??
                                                                []
                                                            ).map((option) => (
                                                                <option
                                                                    key={option}
                                                                    value={
                                                                        option
                                                                    }
                                                                >
                                                                    {option}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ) : question.type ===
                                                      'checkbox' ? (
                                                        <label className="flex items-center gap-2 text-sm">
                                                            <input
                                                                id={`answer-${question.id}`}
                                                                name={`answers[${question.id}]`}
                                                                type="checkbox"
                                                                value="1"
                                                                required={
                                                                    question.required
                                                                }
                                                                className="accent-green-700"
                                                            />
                                                            Yes
                                                        </label>
                                                    ) : (
                                                        <Input
                                                            id={`answer-${question.id}`}
                                                            name={`answers[${question.id}]`}
                                                            maxLength={255}
                                                            required={
                                                                question.required
                                                            }
                                                        />
                                                    )}
                                                    {errors[
                                                        `answers.${question.id}`
                                                    ] && (
                                                        <p className="text-sm text-destructive">
                                                            {
                                                                errors[
                                                                    `answers.${question.id}`
                                                                ]
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            ),
                                        )}

                                        {selectedTicket !== undefined &&
                                            selectedTicket.price_cents > 0 && (
                                                <div className="grid gap-4 rounded-lg bg-muted/40 p-4 sm:col-span-2">
                                                    <div>
                                                        <h3 className="font-semibold">
                                                            Payment details ·{' '}
                                                            {formatPrice(
                                                                selectedTicket.price_cents,
                                                            )}
                                                        </h3>
                                                        <p className="mt-1 text-sm text-muted-foreground">
                                                            Enter the details
                                                            for the transfer you
                                                            completed above.
                                                        </p>
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="payment-method">
                                                            Payment method
                                                        </Label>
                                                        <select
                                                            id="payment-method"
                                                            name="payment_method"
                                                            required
                                                            defaultValue=""
                                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                        >
                                                            <option
                                                                value=""
                                                                disabled
                                                            >
                                                                Select a method
                                                            </option>
                                                            <option value="gcash">
                                                                GCash
                                                            </option>
                                                            <option value="maya">
                                                                Maya
                                                            </option>
                                                            <option value="manual">
                                                                Other manual
                                                                transfer
                                                            </option>
                                                        </select>
                                                        {errors.payment_method && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.payment_method
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="reference-number">
                                                            Transfer reference
                                                            number
                                                        </Label>
                                                        <Input
                                                            id="reference-number"
                                                            name="reference_number"
                                                            maxLength={100}
                                                        />
                                                        {errors.reference_number && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.reference_number
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="payment-proof">
                                                            Payment proof (image
                                                            or PDF, up to 5 MB)
                                                        </Label>
                                                        <Input
                                                            id="payment-proof"
                                                            name="payment_proof"
                                                            type="file"
                                                            accept="image/jpeg,image/png,image/webp,application/pdf"
                                                            required
                                                        />
                                                        {errors.payment_proof && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.payment_proof
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="promo-code">
                                                            Promo code
                                                            (optional)
                                                        </Label>
                                                        <Input
                                                            id="promo-code"
                                                            name="promo_code"
                                                            maxLength={32}
                                                            autoCapitalize="characters"
                                                        />
                                                        {errors.promo_code && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.promo_code
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <label className="flex items-start gap-2 text-sm sm:col-span-2">
                                                        <input
                                                            type="checkbox"
                                                            name="payment_completed"
                                                            value="1"
                                                            required
                                                            className="mt-1 accent-green-700"
                                                        />
                                                        <span>
                                                            I have completed
                                                            this payment before
                                                            submitting my
                                                            registration.
                                                        </span>
                                                    </label>
                                                    {errors.payment_completed && (
                                                        <p className="text-sm text-destructive sm:col-span-2">
                                                            {
                                                                errors.payment_completed
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                        <p className="text-sm text-muted-foreground sm:col-span-2">
                                            {selectedTicket !== undefined &&
                                            selectedTicket.price_cents > 0
                                                ? 'Your ticket will be confirmed after the organizer verifies your payment.'
                                                : event.registration_requires_approval
                                                  ? 'Your registration will be confirmed after organizer approval.'
                                                  : 'A confirmation email will be sent to you.'}
                                        </p>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="sm:col-span-2 sm:justify-self-start"
                                        >
                                            {processing
                                                ? 'Submitting…'
                                                : event.ticket_types.length >
                                                        0 &&
                                                    firstAvailableTicket ===
                                                        undefined
                                                  ? 'Tickets unavailable'
                                                  : selectedTicket !==
                                                          undefined &&
                                                      selectedTicket.price_cents >
                                                          0
                                                    ? 'Submit payment & register'
                                                    : event.capacity !== null &&
                                                        event.registration_count >=
                                                            event.capacity
                                                      ? 'Join waitlist'
                                                      : 'Register'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Registration is closed because the event has
                                started.
                            </p>
                        )}
                    </section>

                    {event.description && (
                        <section className="space-y-2">
                            <h2 className="text-xl font-semibold">
                                About this event
                            </h2>
                            <p className="whitespace-pre-line text-muted-foreground">
                                {event.description}
                            </p>
                        </section>
                    )}

                    {event.gallery_urls.length > 0 && (
                        <section className="space-y-3">
                            <h2 className="text-xl font-semibold">Gallery</h2>
                            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                                {event.gallery_urls.map((url) => (
                                    <img
                                        key={url}
                                        src={url}
                                        alt={`${event.title} gallery`}
                                        className="aspect-[4/3] size-full rounded-lg object-cover"
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </article>
            </main>
        </>
    );
}
