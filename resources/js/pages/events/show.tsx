import { useState } from 'react';
import { Form, Head } from '@inertiajs/react';
import { CalendarDays, MapPin, UsersRound } from 'lucide-react';
import { store as registerForEvent } from '@/actions/App/Http/Controllers/RegistrationController';
import { EventCountdown } from '@/components/event-countdown';
import { EventBannerPlaceholder } from '@/components/event-banner-placeholder';
import { GoogleLocationMap } from '@/components/google-location-picker';
import type { RegistrationQuestion } from '@/components/registration-question-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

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
    location_latitude: number | null;
    location_longitude: number | null;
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
    payment_qr_urls: { gcash: string | null; maya: string | null };
    event_type: string | null;
    category: string | null;
    banner_url: string | null;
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
        hour12: true,
        timeZone: timezone,
    }).format(new Date(value));
}

function formatEventDateRange(
    startsAt: string,
    endsAt: string | null,
    timezone: string,
): string {
    if (endsAt === null) {
        return formatEventDate(startsAt, timezone);
    }

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);
    const dateFormatter = new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeZone: timezone,
    });
    const timeFormatter = new Intl.DateTimeFormat(undefined, {
        timeStyle: 'short',
        hour12: true,
        timeZone: timezone,
    });
    const startDateLabel = dateFormatter.format(startDate);
    const endDateLabel = dateFormatter.format(endDate);
    const startTimeLabel = timeFormatter.format(startDate);
    const endTimeLabel = timeFormatter.format(endDate);

    return startDateLabel === endDateLabel
        ? `${startDateLabel} · ${startTimeLabel} – ${endTimeLabel}`
        : `${startDateLabel} · ${startTimeLabel} – ${endDateLabel} · ${endTimeLabel}`;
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
    const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
    const [selectedSessionIds, setSelectedSessionIds] = useState<number[]>([]);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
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
            <main className="mx-auto min-h-screen w-full max-w-screen-2xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
                <section className="relative isolate overflow-hidden rounded-3xl border bg-gradient-to-br from-primary/15 via-background to-chart-2/10 shadow-sm">
                    {event.banner_url ? (
                        <img
                            src={event.banner_url}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 size-full object-cover opacity-25"
                        />
                    ) : (
                        <EventBannerPlaceholder />
                    )}
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/75 to-primary/15"
                    />
                    <div className="relative space-y-7 p-5 sm:p-8">
                        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-start">
                            <div className="min-w-0 space-y-3">
                                {event.organization_name && (
                                    <p className="text-sm font-medium text-muted-foreground">
                                        {event.organization_name}
                                    </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
                                        {event.event_type ??
                                            event.category ??
                                            'Event'}
                                    </span>
                                    <span className="rounded-full border bg-background/80 px-3 py-1 text-xs font-medium">
                                        Published
                                    </span>
                                    <span className="rounded-full border bg-background/80 px-3 py-1 text-xs font-medium">
                                        Public
                                    </span>
                                </div>
                                <h1 className="max-w-3xl text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
                                    {event.title}
                                </h1>
                                {event.description && (
                                    <div className="max-w-2xl space-y-1">
                                        <p
                                            className={`text-sm leading-5 whitespace-pre-line text-muted-foreground sm:text-base ${isDescriptionExpanded ? '' : 'line-clamp-3'}`}
                                        >
                                            {event.description}
                                        </p>
                                        {event.description.length > 220 && (
                                            <button
                                                type="button"
                                                className="text-sm font-medium text-primary hover:underline"
                                                onClick={() =>
                                                    setIsDescriptionExpanded(
                                                        (expanded) => !expanded,
                                                    )
                                                }
                                            >
                                                {isDescriptionExpanded
                                                    ? 'Show less'
                                                    : 'Read more'}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="flex shrink-0 justify-end xl:pt-4">
                                <EventCountdown
                                    startsAt={event.starts_at}
                                    endsAt={event.ends_at}
                                    className="text-slate-950 drop-shadow-[0_2px_5px_rgba(0,0,0,0.3)] dark:text-white [&_span]:text-slate-950 dark:[&_span]:text-white"
                                />
                            </div>
                        </div>
                        <dl className="grid gap-3 border-t border-border/70 pt-5 sm:grid-cols-2 xl:grid-cols-3">
                            <div className="flex min-w-0 items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                    <CalendarDays className="size-5" />
                                </span>
                                <div className="min-w-0">
                                    <dt className="text-xs text-muted-foreground">
                                        Date and time
                                    </dt>
                                    <dd className="text-sm font-medium">
                                        {formatEventDateRange(
                                            event.starts_at,
                                            event.ends_at,
                                            event.timezone,
                                        )}
                                        <span className="ml-1 text-muted-foreground">
                                            {event.timezone}
                                        </span>
                                    </dd>
                                </div>
                            </div>
                            <div className="flex min-w-0 items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                    <MapPin className="size-5" />
                                </span>
                                <div className="min-w-0">
                                    <dt className="text-xs text-muted-foreground">
                                        Location
                                    </dt>
                                    <dd className="truncate text-sm font-medium">
                                        {event.venue ??
                                            event.venues[0]?.name ??
                                            'Location to be announced'}
                                    </dd>
                                </div>
                            </div>
                            <div className="flex min-w-0 items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                    <UsersRound className="size-5" />
                                </span>
                                <div className="min-w-0">
                                    <dt className="text-xs text-muted-foreground">
                                        Capacity
                                    </dt>
                                    <dd className="text-sm font-medium">
                                        {event.capacity === null
                                            ? 'No capacity limit'
                                            : `${event.capacity.toLocaleString()} attendees`}
                                    </dd>
                                </div>
                            </div>
                        </dl>
                    </div>
                </section>

                {event.location_latitude !== null &&
                    event.location_longitude !== null && (
                        <section
                            aria-label="Event location map"
                            className="mt-4 rounded-xl border p-4"
                        >
                            <h2 className="mb-3 text-xl font-semibold">
                                Event location
                            </h2>
                            <GoogleLocationMap
                                latitude={event.location_latitude}
                                longitude={event.location_longitude}
                                label="Event location map"
                            />
                        </section>
                    )}

                <article className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                    {event.venues.length > 0 && (
                        <section
                            aria-label="Event locations"
                            className="order-4 space-y-4 rounded-xl border p-4 lg:col-span-2"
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

                    {event.sessions.length > 0 && (
                        <section
                            aria-label="Event agenda"
                            className="order-5 space-y-4 rounded-xl border p-4 lg:col-span-2"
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
                                                                        hour12: true,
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
                        className="order-3 space-y-4 rounded-xl border border-emerald-200 bg-gradient-to-br from-card via-card to-emerald-50/70 p-4 shadow-md sm:p-5 lg:col-span-2 dark:border-emerald-950 dark:to-emerald-950/30"
                    >
                        <div>
                            <h2 className="text-xl font-semibold tracking-tight">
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
                                                <Select
                                                    name="ticket_type_id"
                                                    value={selectedTicketId}
                                                    onValueChange={
                                                        setSelectedTicketId
                                                    }
                                                    required
                                                >
                                                    <SelectTrigger
                                                        id="ticket-type"
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Select a ticket" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {event.ticket_types.map(
                                                            (ticket) => (
                                                                <SelectItem
                                                                    key={
                                                                        ticket.id
                                                                    }
                                                                    value={ticket.id.toString()}
                                                                    disabled={
                                                                        !ticket.is_available
                                                                    }
                                                                >
                                                                    {
                                                                        ticket.name
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {formatPrice(
                                                                        ticket.price_cents,
                                                                    )}
                                                                    {ticket.available_quantity !==
                                                                        null &&
                                                                        ` · ${ticket.available_quantity} left`}
                                                                    {!ticket.is_available &&
                                                                        ' · Unavailable'}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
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
                                                <div className="grid gap-3 rounded-lg border border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-card to-teal-50/60 p-4 shadow-sm sm:col-span-2 dark:border-emerald-900 dark:from-emerald-950/30 dark:via-card dark:to-teal-950/20">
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
                                                                                        hour12: true,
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
                                                        <Select
                                                            name={`answers[${question.id}]`}
                                                            required={
                                                                question.required
                                                            }
                                                            defaultValue=""
                                                        >
                                                            <SelectTrigger
                                                                id={`answer-${question.id}`}
                                                                className="w-full"
                                                            >
                                                                <SelectValue placeholder="Select an answer" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {(
                                                                    question.options ??
                                                                    []
                                                                )
                                                                    .filter(
                                                                        (
                                                                            option,
                                                                        ) =>
                                                                            option !==
                                                                            '',
                                                                    )
                                                                    .map(
                                                                        (
                                                                            option,
                                                                        ) => (
                                                                            <SelectItem
                                                                                key={
                                                                                    option
                                                                                }
                                                                                value={
                                                                                    option
                                                                                }
                                                                            >
                                                                                {
                                                                                    option
                                                                                }
                                                                            </SelectItem>
                                                                        ),
                                                                    )}
                                                            </SelectContent>
                                                        </Select>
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
                                                <div className="grid gap-4 rounded-lg border border-teal-200 bg-gradient-to-br from-emerald-50/70 via-card to-cyan-50/60 p-4 shadow-sm sm:col-span-2 dark:border-teal-900 dark:from-emerald-950/20 dark:via-card dark:to-cyan-950/20">
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="payment-method">
                                                            Payment method
                                                        </Label>
                                                        <Select
                                                            name="payment_method"
                                                            required
                                                            value={
                                                                selectedPaymentMethod
                                                            }
                                                            onValueChange={
                                                                setSelectedPaymentMethod
                                                            }
                                                        >
                                                            <SelectTrigger
                                                                id="payment-method"
                                                                className="w-full"
                                                            >
                                                                <SelectValue placeholder="Select a method" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="gcash">
                                                                    GCash
                                                                </SelectItem>
                                                                <SelectItem value="maya">
                                                                    PayMaya
                                                                </SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                        {errors.payment_method && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.payment_method
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    {selectedPaymentMethod && (
                                                        <div className="grid gap-2 sm:col-span-2">
                                                            <h4 className="font-medium text-emerald-950 dark:text-emerald-100">
                                                                {selectedPaymentMethod ===
                                                                'gcash'
                                                                    ? 'GCash'
                                                                    : 'PayMaya'}{' '}
                                                                QR code
                                                            </h4>
                                                            {event
                                                                .payment_qr_urls[
                                                                selectedPaymentMethod as
                                                                    | 'gcash'
                                                                    | 'maya'
                                                            ] ? (
                                                                <img
                                                                    src={
                                                                        event
                                                                            .payment_qr_urls[
                                                                            selectedPaymentMethod as
                                                                                | 'gcash'
                                                                                | 'maya'
                                                                        ]!
                                                                    }
                                                                    alt={`${selectedPaymentMethod === 'gcash' ? 'GCash' : 'PayMaya'} payment QR code`}
                                                                    className="max-h-64 w-fit rounded-xl border border-emerald-100 bg-white p-3 shadow-md ring-4 ring-emerald-100/70 dark:ring-emerald-950/60"
                                                                />
                                                            ) : (
                                                                <p className="text-sm text-muted-foreground">
                                                                    The
                                                                    organizer
                                                                    has not
                                                                    added a QR
                                                                    code for
                                                                    this payment
                                                                    method.
                                                                    Follow the
                                                                    payment
                                                                    instructions
                                                                    above.
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="reference-number">
                                                            Transfer reference
                                                            number (optional)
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

                </article>
            </main>
        </>
    );
}
