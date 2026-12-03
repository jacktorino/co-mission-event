import { useEffect, useState } from 'react';
import { Form, Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarDays,
    CheckCircle2,
    Download,
    Mail,
    MapPin,
    UsersRound,
} from 'lucide-react';
import { store as registerForEvent } from '@/actions/App/Http/Controllers/RegistrationController';
import { EventCountdown } from '@/components/event-countdown';
import { EventBannerPlaceholder } from '@/components/event-banner-placeholder';
import { FileDropzone } from '@/components/file-dropzone';
import { GoogleLocationMap } from '@/components/google-location-picker';
import type { RegistrationQuestion } from '@/components/registration-question-builder';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
    organizer_email: string | null;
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
        session_category: string | null;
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
    payment_instructions: { gcash: string | null; maya: string | null };
    payment_qr_urls: { gcash: string | null; maya: string | null };
    event_type: string | null;
    category: string | null;
    banner_url: string | null;
};

type PublishedProgram = {
    version: number;
    published_at: string;
    document: {
        pages: Array<{
            id: string;
            name: string;
            width: number;
            height: number;
            background: string;
            elements: Array<{
                id: string;
                type: string;
                x: number;
                y: number;
                width: number;
                height: number;
                rotation: number;
                content: Record<string, unknown>;
                style: Record<string, string | number>;
            }>;
        }>;
    };
} | null;

type SubmittedRegistration = {
    id: number;
    name: string;
    email: string;
    status: string;
    registered_at: string | null;
    qr_code_url: string;
    ticket_order: {
        ticket_name: string;
        order_number: string;
        total_cents: number;
        currency: string;
        status: string;
        payment_method: string | null;
        payment_status: string | null;
    } | null;
};

function RegistrationConfirmation({
    registration,
    onRegisterAnother,
}: {
    registration: SubmittedRegistration;
    onRegisterAnother: () => void;
}) {
    const ticketOrder = registration.ticket_order;

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-lg border bg-background p-5 sm:col-span-2">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
                        <div>
                            <h3 className="font-semibold">Registration received</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Thanks, {registration.name}. Your registration is now{' '}
                                <span className="font-medium capitalize text-foreground">
                                    {registration.status.replaceAll('_', ' ')}
                                </span>
                                .
                            </p>
                            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                                <div>
                                    <dt className="text-muted-foreground">
                                        Registration no.
                                    </dt>
                                    <dd className="font-medium">#{registration.id}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Name</dt>
                                    <dd className="font-medium">{registration.name}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Email</dt>
                                    <dd className="break-all font-medium">
                                        {registration.email}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                    </div>
                    <Button type="button" variant="outline" onClick={onRegisterAnother}>
                        Register a new one
                    </Button>
                </div>
            </section>

            <section className="flex flex-col items-center justify-center rounded-lg border bg-background p-5 text-center">
                <img
                    src={registration.qr_code_url}
                    alt="Your registration check-in QR code"
                    className="size-48 rounded-lg border bg-white p-2"
                />
                <p className="mt-3 text-sm font-medium">Digital ticket</p>
                <p className="mt-1 text-xs text-muted-foreground">
                    Keep this QR code for event check-in.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-4">
                    <a
                        href={registration.qr_code_url}
                        download={`registration-${registration.id}-ticket.svg`}
                    >
                        <Download />
                        Download QR code
                    </a>
                </Button>
            </section>

            <section className="space-y-4 rounded-lg border bg-background p-5">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h3 className="font-semibold">Ticket order</h3>
                        <p className="text-sm text-muted-foreground">
                            {ticketOrder?.order_number ?? 'Registration'}
                        </p>
                    </div>
                    {ticketOrder && (
                        <span className="rounded-full border px-3 py-1 text-xs capitalize">
                            {ticketOrder.status.replaceAll('_', ' ')}
                        </span>
                    )}
                </div>
                {ticketOrder ? (
                    <dl className="grid gap-3 text-sm">
                        <div>
                            <dt className="text-muted-foreground">Ticket</dt>
                            <dd className="font-medium">{ticketOrder.ticket_name}</dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">Total</dt>
                            <dd className="font-medium">
                                {formatPrice(ticketOrder.total_cents)}
                            </dd>
                        </div>
                        {ticketOrder.payment_method && (
                            <div>
                                <dt className="text-muted-foreground">Payment</dt>
                                <dd className="capitalize">
                                    {ticketOrder.payment_method} · {ticketOrder.payment_status}
                                </dd>
                            </div>
                        )}
                    </dl>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        Your free registration has been recorded.
                    </p>
                )}
            </section>

        </div>
    );
}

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

export default function PublicEvent({
    event,
    submittedRegistration,
    publishedProgram,
}: {
    event: PublicEvent;
    submittedRegistration: SubmittedRegistration | null;
    publishedProgram: PublishedProgram;
}) {
    const firstAvailableTicket = event.ticket_types.find(
        (ticket) => ticket.is_available,
    );
    const [selectedTicketId, setSelectedTicketId] = useState(
        firstAvailableTicket?.id.toString() ?? '',
    );
    const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
    const [selectedSessionIds, setSelectedSessionIds] = useState<number[]>([]);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
    const [paymentProofName, setPaymentProofName] = useState<string | null>(
        null,
    );
    const [paymentProofData, setPaymentProofData] = useState<string | null>(
        null,
    );
    const [showSubmittedRegistration, setShowSubmittedRegistration] = useState(
        submittedRegistration !== null,
    );
    const [isRegisterAgainDialogOpen, setIsRegisterAgainDialogOpen] =
        useState(false);
    const [sessionSelectionError, setSessionSelectionError] = useState<
        string | null
    >(null);
    const [publishedPageIndex, setPublishedPageIndex] = useState(0);

    useEffect(() => {
        if (submittedRegistration !== null) {
            setShowSubmittedRegistration(true);
        }
    }, [submittedRegistration]);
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
            <main className="min-h-screen w-full min-w-0 overflow-x-hidden bg-background text-foreground px-4 py-5 sm:px-6 sm:py-6">
                <div className="mx-auto w-full max-w-screen-2xl space-y-5">
                <nav aria-label="Public page navigation">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-medium text-foreground backdrop-blur-sm transition hover:bg-muted"
                    >
                        <ArrowLeft className="size-4" />
                        Back to Co-Mission
                    </Link>
                </nav>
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
                        <dl className="grid gap-3 border-t border-border/70 pt-5 sm:grid-cols-2 xl:grid-cols-4">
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
                                        {event.venue ?? 'Location to be announced'}
                                    </dd>
                                </div>
                            </div>
                            <div className="flex min-w-0 items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                    <Building2 className="size-5" />
                                </span>
                                <div className="min-w-0">
                                    <dt className="text-xs text-muted-foreground">
                                        Venue
                                    </dt>
                                    <dd className="truncate text-sm font-medium">
                                        {event.venues.length > 0
                                            ? event.venues
                                                  .map((venue) => venue.name)
                                                  .join(', ')
                                            : 'Venue to be announced'}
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
                        className="mt-4 rounded-xl border bg-card p-4"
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
                            className="order-4 space-y-4 rounded-xl border bg-card p-4 lg:col-span-2"
                        >
                            <h2 className="text-xl font-semibold">
                                Event locations
                            </h2>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {event.venues.map((venue) => (
                                    <article
                                        key={venue.id}
                                        className="space-y-2 rounded-xl border border-primary/10 bg-primary/[0.04] p-4"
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

                    {publishedProgram && (
                        <section aria-label="Published event program" className="order-4 space-y-4 rounded-xl border bg-card p-4 lg:col-span-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-xl font-semibold">Event program</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">Published version {publishedProgram.version}</p>
                                </div>
                                <button type="button" className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted" onClick={() => window.print()}>Download Program</button>
                            </div>
                            <div className="grid gap-5">
                                {(() => { const page = publishedProgram.document.pages[publishedPageIndex] ?? publishedProgram.document.pages[0]; const pageWidth = page.width || 794; const pageHeight = page.height || 1123; return <article key={page.id} className="relative w-full overflow-hidden rounded-xl border" style={{ aspectRatio: `${pageWidth} / ${pageHeight}`, backgroundColor: page.background, containerType: 'inline-size' }}>
                                        {page.elements.map((element) => {
                                            const content = element.content;
                                            const elementStyle = element.style;
                                            const fontSize = Number(elementStyle.fontSize ?? 18);
                                            const style = {
                                                position: 'absolute' as const,
                                                left: `${(element.x / pageWidth) * 100}%`,
                                                top: `${(element.y / pageHeight) * 100}%`,
                                                width: `${(element.width / pageWidth) * 100}%`,
                                                height: `${(element.height / pageHeight) * 100}%`,
                                                transform: `rotate(${element.rotation ?? 0}deg)`,
                                                color: String(elementStyle.color ?? '#202124'),
                                                backgroundColor: String(elementStyle.backgroundColor ?? 'transparent'),
                                                borderColor: String(elementStyle.borderColor ?? 'transparent'),
                                                borderWidth: `${Number(elementStyle.borderWidth ?? 0)}px`,
                                                borderStyle: 'solid' as const,
                                                borderRadius: `${Number(elementStyle.borderRadius ?? 0)}px`,
                                                opacity: Number(elementStyle.opacity ?? 1),
                                                fontSize: `clamp(8px, ${(fontSize / pageWidth) * 100}cqw, ${fontSize}px)`,
                                                fontFamily: String(elementStyle.fontFamily ?? 'inherit'),
                                                fontWeight: Number(elementStyle.fontWeight ?? 400),
                                                fontStyle: String(elementStyle.fontStyle ?? 'normal'),
                                                textDecoration: String(elementStyle.textDecoration ?? 'none'),
                                                letterSpacing: `${Number(elementStyle.letterSpacing ?? 0)}px`,
                                                lineHeight: Number(elementStyle.lineHeight ?? 1.3),
                                                textAlign: String(elementStyle.textAlign ?? 'left') as 'left' | 'center' | 'right',
                                                overflow: 'hidden' as const,
                                            };
                                            const title = String(content.title ?? content.text ?? '');
                                            const schedule = String(content.schedule ?? '');
                                            const details = String(content.details ?? '');
                                            if (element.type === 'image' && content.url) return <img key={element.id} src={String(content.url)} alt={String(content.alt ?? '')} style={{ ...style, objectFit: String(elementStyle.objectFit ?? 'cover') as 'cover' | 'contain' | 'fill', objectPosition: `${Number(elementStyle.cropX ?? 50)}% ${Number(elementStyle.cropY ?? 50)}%` }} />;
                                            if (element.type === 'shape' || element.type === 'circle' || element.type === 'line' || element.type === 'divider') return <div key={element.id} style={style} />;
                                            if (element.type === 'table') {
                                                const rows = (content.rows as string[][] | undefined) ?? [];
                                                return <div key={element.id} className="grid" style={{ ...style, gridTemplateColumns: `repeat(${rows[0]?.length ?? 1}, minmax(0, 1fr))`, padding: 0 }}>{rows.flatMap((row, rowIndex) => row.map((cell, columnIndex) => <div key={`${rowIndex}-${columnIndex}`} className="border border-current px-2 py-1" style={{ fontSize: 'clamp(7px, 1.5cqw, 12px)' }}>{cell}</div>))}</div>;
                                            }
                                            return <div key={element.id} style={style}>{title}{schedule && <div className="opacity-80">{schedule}</div>}{details && <div className="opacity-70">{details}</div>}</div>;
                                        })}
                                    </article>; })()}
                            {publishedProgram.document.pages.length > 1 && <div className="flex items-center justify-between gap-3"><button type="button" className="rounded-md border px-3 py-1 text-sm disabled:opacity-50" disabled={publishedPageIndex === 0} onClick={() => setPublishedPageIndex((index) => Math.max(0, index - 1))}>Previous page</button><span className="text-sm text-muted-foreground">Page {publishedPageIndex + 1} of {publishedProgram.document.pages.length}</span><button type="button" className="rounded-md border px-3 py-1 text-sm disabled:opacity-50" disabled={publishedPageIndex === publishedProgram.document.pages.length - 1} onClick={() => setPublishedPageIndex((index) => Math.min(publishedProgram.document.pages.length - 1, index + 1))}>Next page</button></div>}
                            </div>
                        </section>
                    )}

                    {event.sessions.length > 0 && (
                        <section
                            aria-label="Event agenda"
                            className="order-5 space-y-4 rounded-xl border bg-card p-4 lg:col-span-2"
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
                                                    className="space-y-2 rounded-xl border border-primary/10 bg-primary/[0.04] p-4"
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
                                                        {session.session_category && (
                                                            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs text-primary">
                                                                {session.session_category}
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
                                                                        className="flex items-start gap-3 rounded-lg border border-primary/10 bg-primary/[0.04] p-3"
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
                        className="order-3 min-w-0 space-y-4 overflow-hidden rounded-xl border bg-card p-4 sm:p-5"
                    >
                        {!showSubmittedRegistration && (
                            <div className="flex items-center justify-between gap-6">
                            <div className="min-w-0">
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
                            </div>
                        )}

                        {submittedRegistration && showSubmittedRegistration ? (
                            <RegistrationConfirmation
                                registration={submittedRegistration}
                                onRegisterAnother={() =>
                                    setIsRegisterAgainDialogOpen(true)
                                }
                            />
                        ) : event.registration_open ? (
                            <Form
                                action={registerForEvent.url({
                                    event: { slug: event.slug },
                                })}
                                method="post"
                                disableWhileProcessing
                                className="grid min-w-0 gap-4 sm:grid-cols-2"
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
                                                <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:col-span-2">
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
                                                <div className="grid gap-5 rounded-2xl border bg-card p-4 sm:col-span-2">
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
                                                        <div className="grid gap-6 sm:col-span-2 lg:grid-cols-2 lg:items-start">
                                                            <div className="grid gap-2">
                                                                <h4 className="font-medium text-primary">
                                                                    {selectedPaymentMethod === 'gcash' ? 'GCash' : 'PayMaya'} QR code
                                                                </h4>
                                                                {event.payment_instructions[selectedPaymentMethod as 'gcash' | 'maya'] && (
                                                                    <p className="text-sm whitespace-pre-line text-muted-foreground">
                                                                        {event.payment_instructions[selectedPaymentMethod as 'gcash' | 'maya']}
                                                                    </p>
                                                                )}
                                                                <div className="flex min-h-48 items-center justify-center rounded-xl border bg-background p-4">
                                                                    {event.payment_qr_urls[selectedPaymentMethod as 'gcash' | 'maya'] ? (
                                                                        <img
                                                                            src={event.payment_qr_urls[selectedPaymentMethod as 'gcash' | 'maya']!}
                                                                            alt={`${selectedPaymentMethod === 'gcash' ? 'GCash' : 'PayMaya'} payment QR code`}
                                                                            className="max-h-56 max-w-full rounded-lg object-contain"
                                                                        />
                                                                    ) : (
                                                                        <p className="max-w-xs text-center text-sm text-muted-foreground">
                                                                             The organizer has not added a QR code for this payment method. Follow the payment instructions shown here.
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="grid gap-2">
                                                                <Label htmlFor="payment-proof">
                                                                    Payment proof (image or PDF, up to 5 MB)
                                                                </Label>
                                                                <FileDropzone
                                                                    id="payment-proof"
                                                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                                                    fileName={paymentProofName}
                                                                    onFileChange={(file) => {
                                                                        setPaymentProofName(
                                                                            file?.name ?? null,
                                                                        );

                                                                        if (file === null) {
                                                                            setPaymentProofData(null);

                                                                            return;
                                                                        }

                                                                        const reader =
                                                                            new FileReader();

                                                                        reader.onload = () => {
                                                                            setPaymentProofData(
                                                                                typeof reader.result ===
                                                                                    'string'
                                                                                    ? reader.result
                                                                                    : null,
                                                                            );
                                                                        };
                                                                        reader.onerror = () =>
                                                                            setPaymentProofData(
                                                                                null,
                                                                            );
                                                                        reader.readAsDataURL(
                                                                            file,
                                                                        );
                                                                    }}
                                                                    description="JPG, PNG, WebP, or PDF up to 5 MB"
                                                                />
                                                                <input
                                                                    type="hidden"
                                                                    name="payment_proof"
                                                                    value={paymentProofData ?? ''}
                                                                />
                                                                {errors.payment_proof && (
                                                                    <p className="text-sm text-destructive">
                                                                        {errors.payment_proof}
                                                                    </p>
                                                                )}
                                                            </div>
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
                                            className="w-full sm:col-span-2"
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
                                                    ? 'Register now'
                                                    : event.capacity !== null &&
                                                        event.registration_count >=
                                                            event.capacity
                                                      ? 'Join waitlist'
                                                      : 'Register now'}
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

                    <aside
                        aria-label="Registration illustration"
                        className="order-3 hidden min-h-[28rem] flex-col items-center justify-center gap-8 rounded-xl border border-white/20 bg-white/10 p-8 lg:flex"
                    >
                        <svg
                            viewBox="0 0 220 170"
                            role="img"
                            aria-label="Registration checklist illustration"
                            className="h-auto w-full max-w-[30rem] text-violet-200"
                        >
                            <rect x="44" y="18" width="116" height="138" rx="16" fill="currentColor" opacity="0.18" />
                            <rect x="57" y="31" width="116" height="138" rx="16" fill="white" stroke="currentColor" strokeWidth="3" />
                            <path d="M91 31v-7c0-7 5-12 12-12h24c7 0 12 5 12 12v7" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
                            <path d="M78 69h64M78 95h30M78 121h25" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" opacity="0.35" />
                            <circle cx="139" cy="95" r="17" fill="currentColor" opacity="0.15" />
                            <path d="m130 95 6 6 12-14" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                            <circle cx="176" cy="49" r="22" fill="#f97316" />
                            <path d="m166 49 7 7 13-16" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <div className="w-full max-w-sm border-t border-white/20 pt-5 text-center text-white">
                            <p className="font-semibold">Need help registering?</p>
                            <p className="mt-1 text-sm text-white/70">
                                Contact the event organizer for questions about tickets or attendance.
                            </p>
                            {event.organizer_email && (
                                <a
                                    href={`mailto:${event.organizer_email}`}
                                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primary transition hover:bg-white/90"
                                >
                                    <Mail className="size-4" />
                                    Contact organizer
                                </a>
                            )}
                        </div>
                    </aside>

                </article>
                </div>
                <Dialog
                    open={isRegisterAgainDialogOpen}
                    onOpenChange={setIsRegisterAgainDialogOpen}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Register another attendee?</DialogTitle>
                            <DialogDescription>
                                Take a screenshot or download your current QR code first. Registering a new attendee will replace this confirmation view on the page.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button" variant="outline">
                                    Keep this registration
                                </Button>
                            </DialogClose>
                            <Button
                                type="button"
                                onClick={() => {
                                    setShowSubmittedRegistration(false);
                                    setIsRegisterAgainDialogOpen(false);
                                }}
                            >
                                Continue to registration
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </main>
        </>
    );
}
