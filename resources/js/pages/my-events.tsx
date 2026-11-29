import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import {
    Archive,
    CalendarDays,
    Check,
    ChevronDown,
    Copy,
    Download,
    ExternalLink,
    FileText,
    Pencil,
    QrCode,
    Send,
    Share2,
    Trash2,
} from 'lucide-react';
import {
    archive as archiveEvent,
    duplicate as duplicateEvent,
    destroy as deleteEvent,
    edit as editEvent,
    publish as publishEvent,
} from '@/actions/App/Http/Controllers/EventController';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { EventCountdown } from '@/components/event-countdown';
import EventManagementSidebar from '@/components/event-management-sidebar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useClipboard } from '@/hooks/use-clipboard';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { myEvents as myEventsRoute } from '@/routes';
import { manage as manageEvent } from '@/routes/events';

type EventItem = {
    id: number;
    can_edit: boolean;
    can_manage_registrations: boolean;
    can_manage_attendees: boolean;
    can_manage_schedule: boolean;
    can_manage_tickets: boolean;
    can_check_in: boolean;
    confirmedRegistrations: number | null;
    checkedIn: number | null;
    ticketRevenueCents: number | null;
    slug: string;
    title: string;
    description: string | null;
    status: 'draft' | 'published' | 'archived';
    starts_at: string;
    ends_at: string | null;
    timezone: string;
    venue: string | null;
    capacity: number | null;
    visibility: 'public' | 'private';
    custom_type: string | null;
    event_type: string | null;
    category_color: string | null;
    banner_url: string | null;
    gallery_urls: string[];
    public_url: string | null;
    public_qr_code_url: string | null;
};

type EventListItem = {
    id: number;
    title: string;
    status: EventItem['status'];
    starts_at: string;
    timezone: string;
    venue: string | null;
    capacity: number | null;
    confirmedRegistrations: number | null;
};

type EventSummary = {
    totalEvents: number;
    upcomingEvents: number;
    draftEvents: number;
    publishedEvents: number;
};

function formatEventDate(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
        timeZone: timezone,
    }).format(new Date(value));
}

function formatCurrency(valueCents: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
        maximumFractionDigits: 2,
    }).format(valueCents / 100);
}

function StatusBadge({ status }: { status: EventItem['status'] }) {
    return (
        <span
            className={cn(
                'rounded-full px-2.5 py-1 text-xs font-medium capitalize',
                status === 'published' &&
                    'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200',
                status === 'draft' &&
                    'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
                status === 'archived' && 'bg-muted text-muted-foreground',
            )}
        >
            {status}
        </span>
    );
}

function EventOverview({
    events,
    summary,
}: {
    events: EventListItem[];
    summary: EventSummary;
}) {
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<
        'all' | EventItem['status']
    >('all');
    const [dateFilter, setDateFilter] = useState<'all' | 'upcoming' | 'past'>(
        'all',
    );
    const now = Date.now();
    const normalizedSearch = searchTerm.trim().toLowerCase();
    const filteredEvents = events
        .filter((event) => {
            const startsAt = Date.parse(event.starts_at);
            const matchesSearch =
                normalizedSearch === '' ||
                `${event.title} ${event.venue ?? ''}`
                    .toLowerCase()
                    .includes(normalizedSearch);
            const matchesStatus =
                statusFilter === 'all' || event.status === statusFilter;
            const matchesDate =
                dateFilter === 'all' ||
                (dateFilter === 'upcoming' && startsAt >= now) ||
                (dateFilter === 'past' && startsAt < now);

            return matchesSearch && matchesStatus && matchesDate;
        })
        .sort((left, right) => {
            const leftStartsAt = Date.parse(left.starts_at);
            const rightStartsAt = Date.parse(right.starts_at);
            const leftIsUpcoming = leftStartsAt >= now;
            const rightIsUpcoming = rightStartsAt >= now;

            if (leftIsUpcoming !== rightIsUpcoming) {
                return leftIsUpcoming ? -1 : 1;
            }

            return leftIsUpcoming
                ? leftStartsAt - rightStartsAt
                : rightStartsAt - leftStartsAt;
        });
    const summaryCards = [
        {
            label: 'Total events',
            value: summary.totalEvents,
            detail: 'Across all statuses',
            icon: CalendarDays,
        },
        {
            label: 'Upcoming',
            value: summary.upcomingEvents,
            detail: 'Published events ahead',
            icon: CalendarDays,
        },
        {
            label: 'Drafts',
            value: summary.draftEvents,
            detail: 'Still being prepared',
            icon: FileText,
        },
        {
            label: 'Published',
            value: summary.publishedEvents,
            detail: 'Open to attendees',
            icon: Send,
        },
    ];

    return (
        <>
            <section
                aria-label="Event summary"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                {summaryCards.map((card) => {
                    const Icon = card.icon;

                    return (
                        <article
                            key={card.label}
                            className="rounded-xl border bg-card p-5"
                        >
                            <div className="flex items-center justify-between gap-3">
                                <h2 className="text-sm font-medium text-muted-foreground">
                                    {card.label}
                                </h2>
                                <Icon
                                    aria-hidden="true"
                                    className="size-4 text-muted-foreground"
                                />
                            </div>
                            <p className="mt-3 text-3xl font-semibold tracking-tight">
                                {card.value.toLocaleString()}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {card.detail}
                            </p>
                        </article>
                    );
                })}
            </section>

            <section aria-label="All events" className="mt-8 space-y-4">
                <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold">
                                All events
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Search, filter, and select an event to manage.
                            </p>
                        </div>
                        <p
                            className="text-sm text-muted-foreground"
                            aria-live="polite"
                        >
                            Showing {filteredEvents.length} of {events.length}
                        </p>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <Input
                            type="search"
                            aria-label="Search events"
                            placeholder="Search title or venue"
                            value={searchTerm}
                            onChange={(event) =>
                                setSearchTerm(event.target.value)
                            }
                            className="sm:max-w-sm"
                        />
                        <Select
                            value={statusFilter}
                            onValueChange={(value) => {
                                if (
                                    value === 'all' ||
                                    value === 'draft' ||
                                    value === 'published' ||
                                    value === 'archived'
                                ) {
                                    setStatusFilter(value);
                                }
                            }}
                        >
                            <SelectTrigger
                                aria-label="Filter by status"
                                className="w-full sm:w-auto"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    All statuses
                                </SelectItem>
                                <SelectItem value="draft">Draft</SelectItem>
                                <SelectItem value="published">
                                    Published
                                </SelectItem>
                                <SelectItem value="archived">
                                    Archived
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        <Select
                            value={dateFilter}
                            onValueChange={(value) => {
                                if (
                                    value === 'all' ||
                                    value === 'upcoming' ||
                                    value === 'past'
                                ) {
                                    setDateFilter(value);
                                }
                            }}
                        >
                            <SelectTrigger
                                aria-label="Filter by date"
                                className="w-full sm:w-auto"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Any date</SelectItem>
                                <SelectItem value="upcoming">
                                    Upcoming
                                </SelectItem>
                                <SelectItem value="past">Past</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {events.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-10 text-center">
                        <p className="font-medium">No events yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Create your first event to start building your
                            program.
                        </p>
                    </div>
                ) : filteredEvents.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-10 text-center">
                        <p className="font-medium">No matching events</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Try adjusting your search or filters.
                        </p>
                        <Button
                            type="button"
                            variant="ghost"
                            className="mt-2"
                            onClick={() => {
                                setSearchTerm('');
                                setStatusFilter('all');
                                setDateFilter('all');
                            }}
                        >
                            Clear filters
                        </Button>
                    </div>
                ) : (
                    <div className="divide-y overflow-hidden rounded-xl border bg-card">
                        {filteredEvents.map((event) => (
                            <div
                                key={event.id}
                                className="flex flex-col gap-4 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="truncate font-semibold">
                                            <Link
                                                href={manageEvent.url(event.id)}
                                                className="hover:text-primary"
                                            >
                                                {event.title}
                                            </Link>
                                        </h3>
                                        <StatusBadge status={event.status} />
                                    </div>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {formatEventDate(
                                            event.starts_at,
                                            event.timezone,
                                        )}
                                        {' · '}
                                        {event.venue ?? 'Venue not set'}
                                    </p>
                                </div>
                                <div className="flex items-center justify-between gap-5 sm:justify-end">
                                    {event.confirmedRegistrations !== null ? (
                                        <div className="text-left sm:text-right">
                                            <p className="text-sm font-medium">
                                                {event.confirmedRegistrations.toLocaleString()}
                                                {event.capacity !== null &&
                                                    ` / ${event.capacity.toLocaleString()}`}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Confirmed registrations
                                            </p>
                                        </div>
                                    ) : event.capacity !== null ? (
                                        <div className="text-left sm:text-right">
                                            <p className="text-sm font-medium">
                                                {event.capacity.toLocaleString()}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Capacity
                                            </p>
                                        </div>
                                    ) : null}
                                    <Button
                                        asChild
                                        size="sm"
                                        variant="outline"
                                        className="justify-start"
                                    >
                                        <Link href={manageEvent.url(event.id)}>
                                            Manage Event
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </>
    );
}

function SelectedEventMetrics({ event }: { event: EventItem }) {
    const metrics: { label: string; value: string; detail: string }[] = [];

    if (event.confirmedRegistrations !== null) {
        metrics.push({
            label: 'Confirmed registrations',
            value:
                event.capacity === null
                    ? event.confirmedRegistrations.toLocaleString()
                    : `${event.confirmedRegistrations.toLocaleString()} / ${event.capacity.toLocaleString()}`,
            detail:
                event.capacity === null
                    ? 'Confirmed attendees'
                    : 'Places reserved',
        });
    }

    if (event.checkedIn !== null) {
        metrics.push({
            label: 'Checked in',
            value: event.checkedIn.toLocaleString(),
            detail: 'Attendees checked in',
        });
    }

    if (event.ticketRevenueCents !== null) {
        metrics.push({
            label: 'Ticket revenue',
            value: formatCurrency(event.ticketRevenueCents),
            detail: 'Paid ticket orders',
        });
    }

    if (metrics.length === 0) {
        return null;
    }

    return (
        <section
            aria-label="Selected event metrics"
            className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
            {metrics.map((metric) => (
                <article
                    key={metric.label}
                    className="rounded-xl border bg-card p-5"
                >
                    <h2 className="text-sm font-medium text-muted-foreground">
                        {metric.label}
                    </h2>
                    <p className="mt-3 text-2xl font-semibold tracking-tight">
                        {metric.value}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {metric.detail}
                    </p>
                </article>
            ))}
        </section>
    );
}

function EventShareMenu({ event }: { event: EventItem }) {
    const [copiedText, copyLink] = useClipboard();
    const [copyFailed, setCopyFailed] = useState(false);

    async function handleCopyLink() {
        if (event.public_url === null) {
            return;
        }

        setCopyFailed(false);

        if (!(await copyLink(event.public_url))) {
            setCopyFailed(true);
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline">
                    <Share2 className="size-4" />
                    Share
                    <ChevronDown className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-3">
                <DropdownMenuLabel className="flex items-center gap-2 px-2">
                    <QrCode className="size-4" />
                    Share event
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {event.public_url !== null &&
                event.public_qr_code_url !== null ? (
                    <div className="space-y-3">
                        <img
                            src={event.public_qr_code_url}
                            alt={`QR code for ${event.title}`}
                            className="mx-auto size-48 rounded border bg-white p-2"
                        />
                        <DropdownMenuItem
                            asChild
                            className="h-9 justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-accent"
                        >
                            <a
                                href={event.public_qr_code_url}
                                download={`${event.slug}-qr.svg`}
                            >
                                <Download className="size-4" />
                                Download QR code
                            </a>
                        </DropdownMenuItem>
                        <div className="flex min-w-0 items-center gap-2">
                            <p
                                className="min-w-0 flex-1 truncate rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground"
                                title={event.public_url}
                            >
                                {event.public_url}
                            </p>
                            <DropdownMenuItem
                                onSelect={(selection) => {
                                    selection.preventDefault();
                                    void handleCopyLink();
                                }}
                                className="h-9 shrink-0 border bg-background px-3"
                            >
                                {copiedText === event.public_url ? (
                                    <Check className="size-4" />
                                ) : (
                                    <Copy className="size-4" />
                                )}
                                {copiedText === event.public_url
                                    ? 'Copied'
                                    : 'Copy'}
                            </DropdownMenuItem>
                        </div>
                        {copyFailed && (
                            <p
                                role="alert"
                                className="px-2 text-xs text-destructive"
                            >
                                Could not copy the link. Please copy it
                                manually.
                            </p>
                        )}
                    </div>
                ) : (
                    <p className="px-2 py-2 text-sm text-muted-foreground">
                        {event.status === 'published'
                            ? 'Make this event public to share it.'
                            : 'Publish this event to make it shareable.'}
                    </p>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export default function MyEvents({
    events,
    summary,
    selectedEvent,
    canManageEvents,
}: {
    events: EventListItem[];
    summary: EventSummary;
    selectedEvent: EventItem | null;
    canManageEvents: boolean;
}) {
    const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
    const [deleteConfirmation, setDeleteConfirmation] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);
    return (
        <>
            <Head
                title={
                    selectedEvent === null ? 'My Events' : selectedEvent.title
                }
            />
            <div
                className={cn(
                    'flex min-h-[calc(100svh-5rem)] w-full flex-col lg:flex-row',
                    selectedEvent !== null &&
                        'lg:h-full lg:min-h-0 lg:overflow-hidden',
                )}
            >
                {selectedEvent !== null && (
                    <EventManagementSidebar event={selectedEvent} />
                )}

                <main
                    className={cn(
                        'min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-12',
                        selectedEvent !== null &&
                            'lg:min-h-0 lg:overflow-y-auto',
                    )}
                >
                    {selectedEvent !== null && (
                        <div className="mb-4">
                            <Breadcrumbs
                                breadcrumbs={[
                                    {
                                        title: 'Events',
                                        href: myEventsRoute(),
                                    },
                                    {
                                        title: selectedEvent.title,
                                        href: manageEvent.url(selectedEvent.id),
                                    },
                                ]}
                            />
                        </div>
                    )}
                    <header className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                {selectedEvent === null
                                    ? 'My Events'
                                    : 'Event overview'}
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {selectedEvent === null
                                    ? 'Plan upcoming events and keep track of your program.'
                                    : 'Review event details and the tools available to you.'}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            {selectedEvent !== null ? (
                                <EventShareMenu event={selectedEvent} />
                            ) : (
                                canManageEvents && (
                                    <Button asChild>
                                        <Link href="/dashboard">
                                            Create event
                                        </Link>
                                    </Button>
                                )
                            )}
                        </div>
                    </header>

                    <section
                        aria-label={
                            selectedEvent === null
                                ? 'Event overview'
                                : 'Selected event'
                        }
                        className="mt-8 min-w-0"
                    >
                        {selectedEvent === null ? (
                            <EventOverview events={events} summary={summary} />
                        ) : (
                            <>
                                <SelectedEventMetrics event={selectedEvent} />
                                <div className="grid grid-cols-1 gap-4">
                                    {[selectedEvent].map((event) => (
                                        <article
                                            key={event.id}
                                            className="@container overflow-hidden rounded-xl border border-border bg-card shadow-sm"
                                        >
                                            <div className="grid grid-cols-1">
                                                <div className="relative h-40 w-full overflow-hidden bg-muted sm:h-48">
                                                    {event.banner_url ? (
                                                        <img
                                                            src={
                                                                event.banner_url
                                                            }
                                                            alt={`${event.title} banner`}
                                                            className="size-full object-cover object-center"
                                                        />
                                                    ) : (
                                                        <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                                                            No banner
                                                        </div>
                                                    )}
                                                    <div
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/10"
                                                    />
                                                    {event.status ===
                                                        'published' &&
                                                        event.visibility ===
                                                            'public' &&
                                                        event.public_url !==
                                                            null && (
                                                            <div className="absolute top-3 right-3 z-10 flex items-center gap-2 sm:top-4 sm:right-4">
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="border-white/35 bg-black/35 text-white shadow-sm backdrop-blur-md hover:bg-black/55 hover:text-white"
                                                                >
                                                                    <a
                                                                        href={
                                                                            event.public_url
                                                                        }
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                    >
                                                                        <ExternalLink className="size-4" />
                                                                        View
                                                                        public
                                                                        page
                                                                    </a>
                                                                </Button>
                                                            </div>
                                                        )}
                                                    {event.status !==
                                                        'archived' && (
                                                        <EventCountdown
                                                            startsAt={
                                                                event.starts_at
                                                            }
                                                            endsAt={
                                                                event.ends_at
                                                            }
                                                            className="absolute bottom-3 left-3 px-2 py-1 text-lg font-bold tracking-tight text-white drop-shadow-lg sm:bottom-4 sm:left-4 sm:text-xl"
                                                        />
                                                    )}
                                                </div>
                                                <div className="min-w-0 space-y-4 p-5">
                                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <h2 className="truncate text-lg font-semibold">
                                                                {event.title}
                                                            </h2>
                                                            <p className="mt-1 text-sm text-muted-foreground">
                                                                {event.custom_type ??
                                                                    event.event_type ??
                                                                    'Event'}
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center justify-end gap-2">
                                                            <StatusBadge
                                                                status={
                                                                    event.status
                                                                }
                                                            />
                                                            <span className="rounded-full border px-2.5 py-1 text-xs capitalize">
                                                                {
                                                                    event.visibility
                                                                }
                                                            </span>
                                                            {event.can_edit &&
                                                                event.status !==
                                                                    'archived' && (
                                                                    <Tooltip>
                                                                        <TooltipTrigger
                                                                            asChild
                                                                        >
                                                                            <Button
                                                                                size="icon"
                                                                                variant="outline"
                                                                                aria-label="Archive event"
                                                                                onClick={() => {
                                                                                    if (
                                                                                        window.confirm(
                                                                                            `Archive "${event.title}"?`,
                                                                                        )
                                                                                    ) {
                                                                                        router.post(
                                                                                            archiveEvent.url(
                                                                                                event.id,
                                                                                            ),
                                                                                            {},
                                                                                            {
                                                                                                preserveScroll: true,
                                                                                            },
                                                                                        );
                                                                                    }
                                                                                }}
                                                                            >
                                                                                <Archive />
                                                                            </Button>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent>
                                                                            Archive
                                                                            event
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                )}
                                                            {event.can_edit && (
                                                                <Tooltip>
                                                                    <TooltipTrigger
                                                                        asChild
                                                                    >
                                                                        <Button
                                                                            size="icon"
                                                                            variant="outline"
                                                                            aria-label="Duplicate event"
                                                                            onClick={() =>
                                                                                router.post(
                                                                                    duplicateEvent.url(
                                                                                        event.id,
                                                                                    ),
                                                                                    {},
                                                                                    {
                                                                                        preserveScroll: true,
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            <Copy />
                                                                        </Button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent>
                                                                        Duplicate
                                                                        event
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            )}
                                                            {event.can_edit && (
                                                                <Tooltip>
                                                                    <TooltipTrigger
                                                                        asChild
                                                                    >
                                                                        <Button
                                                                            asChild
                                                                            size="icon"
                                                                            variant="outline"
                                                                            aria-label="Edit event"
                                                                        >
                                                                            <Link
                                                                                href={editEvent.url(
                                                                                    event.id,
                                                                                )}
                                                                            >
                                                                                <Pencil />
                                                                            </Link>
                                                                        </Button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent>
                                                                        Edit
                                                                        event
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            )}
                                                            {event.can_edit && (
                                                                <Tooltip>
                                                                    <TooltipTrigger
                                                                        asChild
                                                                    >
                                                                        <Button
                                                                            size="icon"
                                                                            variant="destructive"
                                                                            aria-label="Delete event"
                                                                            onClick={() => {
                                                                                setDeleteConfirmation(
                                                                                    '',
                                                                                );
                                                                                setDeletingEvent(
                                                                                    event,
                                                                                );
                                                                            }}
                                                                        >
                                                                            <Trash2 />
                                                                        </Button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent>
                                                                        Delete
                                                                        event
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                                                        <span>
                                                            {formatEventDate(
                                                                event.starts_at,
                                                                event.timezone,
                                                            )}{' '}
                                                            ({event.timezone})
                                                        </span>
                                                        {event.venue && (
                                                            <span>
                                                                {event.venue}
                                                            </span>
                                                        )}
                                                        {event.capacity && (
                                                            <span>
                                                                Capacity:{' '}
                                                                {event.capacity}
                                                            </span>
                                                        )}
                                                        {event.gallery_urls
                                                            .length > 0 && (
                                                            <span>
                                                                {
                                                                    event
                                                                        .gallery_urls
                                                                        .length
                                                                }{' '}
                                                                gallery images
                                                            </span>
                                                        )}
                                                    </div>

                                                    {event.description && (
                                                        <p className="line-clamp-2 text-sm text-muted-foreground">
                                                            {event.description}
                                                        </p>
                                                    )}

                                                    <div className="space-y-4 border-t pt-4">
                                                        {event.can_edit && (
                                                            <>
                                                                <Dialog
                                                                    open={
                                                                        deletingEvent?.id ===
                                                                        event.id
                                                                    }
                                                                    onOpenChange={(
                                                                        open,
                                                                    ) => {
                                                                        if (
                                                                            !open &&
                                                                            !isDeleting
                                                                        ) {
                                                                            setDeletingEvent(
                                                                                null,
                                                                            );
                                                                            setDeleteConfirmation(
                                                                                '',
                                                                            );
                                                                        }
                                                                    }}
                                                                >
                                                                    <DialogContent>
                                                                        <DialogHeader>
                                                                            <DialogTitle>
                                                                                Delete
                                                                                event?
                                                                            </DialogTitle>
                                                                            <DialogDescription>
                                                                                This
                                                                                will
                                                                                remove
                                                                                “
                                                                                {
                                                                                    event.title
                                                                                }
                                                                                ”
                                                                                from
                                                                                event
                                                                                management.
                                                                                Type{' '}
                                                                                <span className="font-semibold text-foreground">
                                                                                    delete
                                                                                </span>{' '}
                                                                                to
                                                                                confirm.
                                                                            </DialogDescription>
                                                                        </DialogHeader>
                                                                        <Input
                                                                            autoComplete="off"
                                                                            autoFocus
                                                                            aria-label="Type delete to confirm"
                                                                            value={
                                                                                deleteConfirmation
                                                                            }
                                                                            onChange={(
                                                                                inputEvent,
                                                                            ) =>
                                                                                setDeleteConfirmation(
                                                                                    inputEvent
                                                                                        .target
                                                                                        .value,
                                                                                )
                                                                            }
                                                                            placeholder="Type delete"
                                                                        />
                                                                        <DialogFooter>
                                                                            <Button
                                                                                variant="outline"
                                                                                disabled={
                                                                                    isDeleting
                                                                                }
                                                                                onClick={() =>
                                                                                    setDeletingEvent(
                                                                                        null,
                                                                                    )
                                                                                }
                                                                            >
                                                                                Cancel
                                                                            </Button>
                                                                            <Button
                                                                                variant="destructive"
                                                                                disabled={
                                                                                    deleteConfirmation !==
                                                                                        'delete' ||
                                                                                    isDeleting
                                                                                }
                                                                                onClick={() => {
                                                                                    setIsDeleting(
                                                                                        true,
                                                                                    );
                                                                                    router.delete(
                                                                                        deleteEvent.url(
                                                                                            event.id,
                                                                                        ),
                                                                                        {
                                                                                            preserveScroll: true,
                                                                                            onFinish:
                                                                                                () =>
                                                                                                    setIsDeleting(
                                                                                                        false,
                                                                                                    ),
                                                                                        },
                                                                                    );
                                                                                }}
                                                                            >
                                                                                {isDeleting
                                                                                    ? 'Deleting…'
                                                                                    : 'Delete event'}
                                                                            </Button>
                                                                        </DialogFooter>
                                                                    </DialogContent>
                                                                </Dialog>
                                                            </>
                                                        )}
                                                        {event.can_edit &&
                                                            event.status ===
                                                                'draft' && (
                                                                <div className="flex justify-end border-t pt-4">
                                                                    <Button
                                                                        size="sm"
                                                                        onClick={() =>
                                                                            router.post(
                                                                                publishEvent.url(
                                                                                    event.id,
                                                                                ),
                                                                                {},
                                                                                {
                                                                                    preserveScroll: true,
                                                                                },
                                                                            )
                                                                        }
                                                                    >
                                                                        <Send className="size-4" />
                                                                        Publish
                                                                        event
                                                                    </Button>
                                                                </div>
                                                            )}
                                                    </div>
                                                </div>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            </>
                        )}
                    </section>
                </main>
            </div>
        </>
    );
}
