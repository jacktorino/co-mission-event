import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import {
    Archive,
    BellRing,
    Blocks,
    CalendarDays,
    Copy,
    ExternalLink,
    FileText,
    LayoutGrid,
    List,
    Pencil,
    Send,
    Trash2,
} from 'lucide-react';
import {
    archive as archiveEvent,
    draft as draftEvent,
    duplicate as duplicateEvent,
    destroy as deleteEvent,
    edit as editEvent,
    publish as publishEvent,
} from '@/actions/App/Http/Controllers/EventController';
import { edit as editSchedule } from '@/actions/App/Http/Controllers/EventScheduleController';
import { index as attendeesIndex } from '@/actions/App/Http/Controllers/EventAttendeeController';
import EventCommunicationController from '@/actions/App/Http/Controllers/EventCommunicationController';
import { index as registrationsIndex } from '@/actions/App/Http/Controllers/EventRegistrationController';
import { index as eventModulesIndex } from '@/actions/App/Http/Controllers/EventModuleController';
import { index as checkinIndex } from '@/routes/events/attendees/check-in';
import { EventCountdown } from '@/components/event-countdown';
import { index as ticketsIndex } from '@/actions/App/Http/Controllers/TicketingController';
import { Button } from '@/components/ui/button';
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
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { myEvents as myEventsRoute } from '@/routes';

type EventItem = {
    id: number;
    can_edit: boolean;
    can_manage_registrations: boolean;
    can_manage_attendees: boolean;
    can_manage_schedule: boolean;
    can_manage_tickets: boolean;
    can_check_in: boolean;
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
    public_url: string;
};

type PaginatedEvents = {
    data: EventItem[];
    total: number;
    links: Array<{
        url: string | null;
        label: string;
        active: boolean;
    }>;
};

type EventStatus = 'all' | 'draft' | 'published' | 'archived';

function formatEventDate(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone,
    }).format(new Date(value));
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

export default function MyEvents({
    events,
    statusCounts,
    activeStatus,
    canManageEvents,
}: {
    events: PaginatedEvents;
    statusCounts: Record<string, number>;
    activeStatus: EventStatus;
    canManageEvents: boolean;
}) {
    const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);
    const [deleteConfirmation, setDeleteConfirmation] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

    const allCount = Object.values(statusCounts).reduce(
        (total, count) => total + count,
        0,
    );
    const filters: Array<{ value: EventStatus; label: string; count: number }> =
        [
            { value: 'all', label: 'All events', count: allCount },
            {
                value: 'draft',
                label: 'Drafts',
                count: statusCounts.draft ?? 0,
            },
            {
                value: 'published',
                label: 'Published',
                count: statusCounts.published ?? 0,
            },
            {
                value: 'archived',
                label: 'Archived',
                count: statusCounts.archived ?? 0,
            },
        ];

    return (
        <>
            <Head title="Event Management" />
            <div className="flex min-h-[calc(100svh-5rem)] w-full flex-col md:flex-row">
                <aside className="w-full shrink-0 border-b border-green-100 bg-green-50/40 px-4 py-6 md:w-52 md:border-r md:border-b-0 md:py-8 dark:border-zinc-800 dark:bg-zinc-950/40">
                    <h2 className="mb-3 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Event Management
                    </h2>
                    <nav
                        aria-label="Event filters"
                        className="flex gap-1 overflow-x-auto md:flex-col"
                    >
                        {filters.map((filter) => (
                            <Button
                                key={filter.value}
                                asChild
                                type="button"
                                size="sm"
                                variant="ghost"
                                className={cn(
                                    'w-full justify-start',
                                    activeStatus === filter.value &&
                                        'bg-green-100 text-green-900 hover:bg-green-100 dark:bg-green-950 dark:text-green-100 dark:hover:bg-green-950',
                                )}
                            >
                                <Link
                                    href={myEventsRoute({
                                        query: {
                                            status:
                                                filter.value === 'all'
                                                    ? undefined
                                                    : filter.value,
                                        },
                                    })}
                                    aria-current={
                                        activeStatus === filter.value
                                            ? 'page'
                                            : undefined
                                    }
                                >
                                    {filter.value === 'draft' ? (
                                        <FileText className="size-4 shrink-0" />
                                    ) : (
                                        <CalendarDays className="size-4 shrink-0" />
                                    )}
                                    <span>{filter.label}</span>
                                    <span className="ml-auto text-xs text-muted-foreground">
                                        {filter.count}
                                    </span>
                                </Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-12">
                    <header className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                Event Management
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                Create, publish, and manage your events.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <div
                                role="group"
                                aria-label="Event view"
                                className="flex items-center rounded-lg border p-1"
                            >
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        viewMode === 'grid'
                                            ? 'secondary'
                                            : 'ghost'
                                    }
                                    aria-label="Grid view"
                                    aria-pressed={viewMode === 'grid'}
                                    onClick={() => setViewMode('grid')}
                                >
                                    <LayoutGrid className="size-4" />
                                    Grid
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        viewMode === 'list'
                                            ? 'secondary'
                                            : 'ghost'
                                    }
                                    aria-label="List view"
                                    aria-pressed={viewMode === 'list'}
                                    onClick={() => setViewMode('list')}
                                >
                                    <List className="size-4" />
                                    List
                                </Button>
                            </div>
                            {canManageEvents && (
                                <Button asChild>
                                    <Link href="/dashboard">Create event</Link>
                                </Button>
                            )}
                        </div>
                    </header>

                    <section aria-label="Events" className="mt-8 min-w-0">
                        {events.data.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-10 text-center">
                                <p className="font-medium">
                                    {activeStatus === 'all'
                                        ? 'No events yet'
                                        : `No ${activeStatus} events`}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {activeStatus === 'all'
                                        ? 'Create an event to start managing your event details, media, and visibility.'
                                        : `There are no ${activeStatus} events to display.`}
                                </p>
                            </div>
                        ) : (
                            <div
                                className={cn(
                                    'grid gap-4',
                                    viewMode === 'grid'
                                        ? 'grid-cols-1 lg:grid-cols-2'
                                        : 'grid-cols-1',
                                )}
                            >
                                {events.data.map((event) => (
                                    <article
                                        key={event.id}
                                        className="@container overflow-hidden rounded-xl border border-border bg-card shadow-sm"
                                    >
                                        <div className="grid grid-cols-1">
                                            <div className="relative h-40 w-full overflow-hidden bg-muted sm:h-48">
                                                {event.banner_url ? (
                                                    <img
                                                        src={event.banner_url}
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
                                                {event.status === 'published' &&
                                                    event.visibility ===
                                                        'public' && (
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
                                                                    View public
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
                                                        endsAt={event.ends_at}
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
                                                            {event.visibility}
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
                                                                    Edit event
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
                                                                    Delete event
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
                                                    {event.gallery_urls.length >
                                                        0 && (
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
                                                    <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2">
                                                        {event.can_edit && (
                                                            <section className="rounded-lg bg-muted/35 p-3">
                                                                <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                                                    Event tools
                                                                </h3>
                                                                <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
                                                                    {event.can_edit && (
                                                                        <>
                                                                            <Button
                                                                                asChild
                                                                                size="sm"
                                                                                variant="outline"
                                                                            >
                                                                                <Link
                                                                                    href={EventCommunicationController.index.url(
                                                                                        event.id,
                                                                                    )}
                                                                                >
                                                                                    <BellRing className="size-4" />
                                                                                    Announcements
                                                                                </Link>
                                                                            </Button>
                                                                            <Button
                                                                                asChild
                                                                                size="sm"
                                                                                variant="outline"
                                                                            >
                                                                                <Link
                                                                                    href={eventModulesIndex.url(
                                                                                        event.id,
                                                                                    )}
                                                                                >
                                                                                    <Blocks className="size-4" />
                                                                                    Special
                                                                                    modules
                                                                                </Link>
                                                                            </Button>
                                                                            {event.status !==
                                                                                'draft' && (
                                                                                <Button
                                                                                    size="sm"
                                                                                    variant="outline"
                                                                                    onClick={() =>
                                                                                        router.post(
                                                                                            draftEvent.url(
                                                                                                event.id,
                                                                                            ),
                                                                                            {},
                                                                                            {
                                                                                                preserveScroll: true,
                                                                                            },
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    <FileText className="size-4" />
                                                                                    {event.status ===
                                                                                    'archived'
                                                                                        ? 'Restore as draft'
                                                                                        : 'Make draft'}
                                                                                </Button>
                                                                            )}
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </section>
                                                        )}
                                                        {(event.can_manage_schedule ||
                                                            event.can_manage_tickets ||
                                                            event.can_manage_registrations ||
                                                            event.can_manage_attendees ||
                                                            event.can_check_in) && (
                                                            <section className="rounded-lg bg-muted/35 p-3">
                                                                <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                                                    Attendees
                                                                    &amp;
                                                                    payments
                                                                </h3>
                                                                <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
                                                                    {event.can_manage_schedule && (
                                                                        <Button
                                                                            asChild
                                                                            size="sm"
                                                                            variant="outline"
                                                                        >
                                                                            <Link
                                                                                href={editSchedule.url(
                                                                                    event.id,
                                                                                )}
                                                                            >
                                                                                <CalendarDays className="size-4" />
                                                                                Schedule
                                                                            </Link>
                                                                        </Button>
                                                                    )}
                                                                    {event.can_manage_tickets && (
                                                                        <Button
                                                                            asChild
                                                                            size="sm"
                                                                            variant="outline"
                                                                        >
                                                                            <Link
                                                                                href={ticketsIndex.url(
                                                                                    event.id,
                                                                                )}
                                                                            >
                                                                                Tickets
                                                                                &amp;
                                                                                payments
                                                                            </Link>
                                                                        </Button>
                                                                    )}
                                                                    {event.can_manage_registrations && (
                                                                        <Button
                                                                            asChild
                                                                            size="sm"
                                                                            variant="outline"
                                                                        >
                                                                            <Link
                                                                                href={registrationsIndex.url(
                                                                                    event.id,
                                                                                )}
                                                                            >
                                                                                Registrations
                                                                            </Link>
                                                                        </Button>
                                                                    )}
                                                                    {event.can_manage_attendees && (
                                                                        <Button
                                                                            asChild
                                                                            size="sm"
                                                                            variant="outline"
                                                                        >
                                                                            <Link
                                                                                href={attendeesIndex.url(
                                                                                    event.id,
                                                                                )}
                                                                            >
                                                                                Attendees
                                                                            </Link>
                                                                        </Button>
                                                                    )}
                                                                    {event.can_check_in && (
                                                                        <Button
                                                                            asChild
                                                                            size="sm"
                                                                            variant="outline"
                                                                        >
                                                                            <Link
                                                                                href={checkinIndex.url(
                                                                                    event.id,
                                                                                )}
                                                                            >
                                                                                Check-in
                                                                            </Link>
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            </section>
                                                        )}
                                                    </div>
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
                        )}

                        {events.links.length > 3 && (
                            <nav
                                aria-label="Event pages"
                                className="flex flex-wrap justify-center gap-2 pt-4"
                            >
                                {events.links.map((link, index) => {
                                    const label = link.label.includes(
                                        'Previous',
                                    )
                                        ? 'Previous'
                                        : link.label.includes('Next')
                                          ? 'Next'
                                          : link.label;

                                    return link.url ? (
                                        <Button
                                            key={`${link.label}-${index}`}
                                            asChild
                                            size="sm"
                                            variant={
                                                link.active
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                        >
                                            <Link href={link.url}>{label}</Link>
                                        </Button>
                                    ) : (
                                        <Button
                                            key={`${link.label}-${index}`}
                                            size="sm"
                                            variant="outline"
                                            disabled
                                        >
                                            {label}
                                        </Button>
                                    );
                                })}
                            </nav>
                        )}
                    </section>
                </main>
            </div>
        </>
    );
}
