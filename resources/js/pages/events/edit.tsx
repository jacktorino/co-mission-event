import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePoll } from '@inertiajs/react';
import {
    CalendarDays,
    Check,
    ClipboardList,
    ChevronDown,
    Copy,
    CreditCard,
    Download,
    ExternalLink,
    FileText,
    MapPin,
    Pencil,
    Plus,
    QrCode,
    ListChecks,
    ScanLine,
    Send,
    Share2,
    Trash2,
    UsersRound,
} from 'lucide-react';
import {
    draft as draftEvent,
    publish as publishEvent,
    update as updateEvent,
} from '@/actions/App/Http/Controllers/EventController';
import { Button } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/breadcrumbs';
import {
    GoogleLocationPicker,
    type GoogleLocation,
} from '@/components/google-location-picker';
import EventManagementSidebar from '@/components/event-management-sidebar';
import { EventCountdown } from '@/components/event-countdown';
import { EventBannerPlaceholder } from '@/components/event-banner-placeholder';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    DateTimePicker,
    type AvailabilityBooking,
} from '@/components/date-time-picker';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    RegistrationQuestionBuilder,
    type RegistrationQuestion,
} from '@/components/registration-question-builder';
import { myEvents } from '@/routes';
import { formatTime12Hour } from '@/lib/date-time';
import { manage as manageEvent } from '@/routes/events';
import { useInitials } from '@/hooks/use-initials';
import { useClipboard } from '@/hooks/use-clipboard';
import { prepareEventImageUpload } from '@/lib/prepare-event-image';
import venuesRoute from '@/routes/organization/venues';
import staffRoutes from '@/routes/organization/staff';
import {
    destroy as removeEventStaff,
    permissions as updateEventStaffPermissions,
} from '@/routes/events/staff';

type EventVenue = {
    id: number;
    name: string;
    type: 'physical' | 'online' | 'hybrid';
    capacity: number | null;
};

type EventDetails = {
    id: number;
    can_edit: boolean;
    can_manage_registrations: boolean;
    can_manage_attendees: boolean;
    can_manage_schedule: boolean;
    can_manage_tickets: boolean;
    can_check_in: boolean;
    pending_payments: number;
    pending_registrations: number;
    slug: string;
    title: string;
    description: string | null;
    venue: string | null;
    location_latitude: number | null;
    location_longitude: number | null;
    location_place_id: string | null;
    venue_ids: number[];
    starts_at: string;
    ends_at: string | null;
    capacity: number | null;
    timezone: string;
    visibility: 'public' | 'private';
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    clear_registration_questions: boolean;
    status: 'draft' | 'published' | 'archived';
    public_url: string | null;
    public_qr_code_url: string | null;
    event_type: string | null;
    banner_url: string | null;
};

type EventFormData = {
    title: string;
    description: string;
    venue: string;
    location_latitude: number | null;
    location_longitude: number | null;
    location_place_id: string;
    starts_at: string;
    ends_at: string;
    capacity: string;
    timezone: string;
    visibility: 'public' | 'private';
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    clear_registration_questions: boolean;
    banner: File | null;
    remove_banner: boolean;
    _method: 'put';
    venue_ids: number[];
};

type EventStaffMember = {
    id: number;
    name: string;
    email: string;
    role: 'organizer' | 'staff';
    permissions: string[] | null;
};

const eventPermissionItems = [
    { key: 'manage_event_features', label: 'Event tools', icon: ListChecks },
    { key: 'manage_schedule', label: 'Schedule', icon: CalendarDays },
    { key: 'manage_tickets', label: 'Ticketing & payments', icon: CreditCard },
    { key: 'manage_registrations', label: 'Registrations', icon: ClipboardList },
    { key: 'manage_attendees', label: 'Attendees', icon: UsersRound },
    { key: 'manage_checkins', label: 'Check-in', icon: ScanLine },
] as const;

function formatEventDate(value: string): string {
    const [date, time] = value.split('T');

    if (!date || !time) {
        return value;
    }

    const localDate = new Date(`${date}T12:00:00`);

    return `${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(localDate)} · ${formatTime12Hour(time)}`;
}

export default function EditEvent({
    event,
    venues,
    availabilityBookings,
    eventStaff,
    canManageStaff,
}: {
    event: EventDetails;
    venues: EventVenue[];
    availabilityBookings: AvailabilityBooking[];
    eventStaff: EventStaffMember[];
    canManageStaff: boolean;
}) {
    usePoll(5000, { only: ['event'] });

    const [copiedText, copyLink] = useClipboard();
    const [copyFailed, setCopyFailed] = useState(false);
    const [isEditFormVisible, setIsEditFormVisible] = useState(false);
    const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(
        null,
    );
    const [isPreparingBanner, setIsPreparingBanner] = useState(false);
    const [locationAddress, setLocationAddress] = useState('');
    const bannerInputRef = useRef<HTMLInputElement>(null);
    const inviteEmailRef = useRef<HTMLInputElement>(null);
    const bannerSelectionId = useRef(0);
    const getInitials = useInitials();
    const form = useForm<EventFormData>({
        title: event.title,
        description: event.description ?? '',
        venue: event.venue ?? '',
        location_latitude: event.location_latitude,
        location_longitude: event.location_longitude,
        location_place_id: event.location_place_id ?? '',
        venue_ids: event.venue_ids,
        starts_at: event.starts_at,
        ends_at: event.ends_at ?? '',
        capacity: event.capacity?.toString() ?? '',
        timezone: event.timezone,
        visibility: event.visibility,
        registration_requires_approval: event.registration_requires_approval,
        registration_questions: event.registration_questions,
        clear_registration_questions: false,
        banner: null,
        remove_banner: false,
        _method: 'put',
    });
    const inviteForm = useForm<{
        email: string;
        role: 'member';
        permissions: string[];
        event_permissions: string[];
        event_id: number;
        event_role: 'organizer' | 'staff';
    }>({
        email: '',
        role: 'member',
        permissions: ['view_events'],
        event_permissions: [],
        event_id: event.id,
        event_role: 'staff',
    });
    const [permissionDrafts, setPermissionDrafts] = useState<
        Record<number, string[]>
    >({});
    const [savingMemberId, setSavingMemberId] = useState<number | null>(null);
    const selectedVenueNames = venues
        .filter((venue) => form.data.venue_ids.includes(venue.id))
        .map((venue) => venue.name);
    const availabilityVenueNames =
        form.data.venue_ids.length > 0 ? selectedVenueNames : [form.data.venue];

    function permissionsForMember(member: EventStaffMember): Set<string> {
        const currentPermissionKeys = new Set(
            eventPermissionItems.map((item) => item.key),
        );
        const assignedPermissions =
            member.permissions === null ||
            (member.role === 'organizer' && member.permissions.length === 0)
                ? member.role === 'organizer'
                    ? eventPermissionItems.map((item) => item.key)
                    : ['manage_checkins']
                : member.permissions;

        return new Set(
            assignedPermissions.filter((permission) =>
                currentPermissionKeys.has(
                    permission as (typeof eventPermissionItems)[number]['key'],
                ),
            ),
        );
    }

    function draftPermissionsForMember(member: EventStaffMember): string[] {
        return permissionDrafts[member.id] ?? Array.from(permissionsForMember(member));
    }

    function updateMemberPermission(
        member: EventStaffMember,
        permission: string,
    ): void {
        const permissions = new Set(draftPermissionsForMember(member));

        if (permissions.has(permission)) {
            permissions.delete(permission);
        } else {
            permissions.add(permission);
        }

        setPermissionDrafts((drafts) => ({
            ...drafts,
            [member.id]: Array.from(permissions),
        }));
    }

    function saveMemberPermissions(member: EventStaffMember): void {
        const permissions = draftPermissionsForMember(member);
        setSavingMemberId(member.id);

        router.patch(
            updateEventStaffPermissions.url({
                event: event.id,
                user: member.id,
            }),
            { permissions },
            {
                preserveScroll: true,
                onSuccess: () =>
                    setPermissionDrafts((drafts) => {
                        const nextDrafts = { ...drafts };
                        delete nextDrafts[member.id];
                        return nextDrafts;
                    }),
                onFinish: () => setSavingMemberId(null),
            },
        );
    }

    function selectEventLocation(location: GoogleLocation | null): void {
        form.setData('location_latitude', location?.latitude ?? null);
        form.setData('location_longitude', location?.longitude ?? null);
        form.setData('location_place_id', location?.placeId ?? '');
    }

    useEffect(() => {
        return () => {
            if (bannerPreviewUrl) {
                URL.revokeObjectURL(bannerPreviewUrl);
            }
        };
    }, [bannerPreviewUrl]);

    async function selectBanner(file: File | null): Promise<void> {
        if (!file) {
            return;
        }

        const selectionId = bannerSelectionId.current + 1;
        bannerSelectionId.current = selectionId;
        setIsPreparingBanner(true);
        setBannerPreviewUrl(null);
        form.clearErrors('banner');
        form.setData('banner', null);
        form.setData('remove_banner', false);

        try {
            const preparedBanner = await prepareEventImageUpload(file);

            if (selectionId !== bannerSelectionId.current) {
                return;
            }

            setBannerPreviewUrl(URL.createObjectURL(preparedBanner));
            form.setData('banner', preparedBanner);
        } catch (error) {
            if (selectionId === bannerSelectionId.current) {
                form.setError(
                    'banner',
                    error instanceof Error
                        ? error.message
                        : 'The banner could not be prepared for upload.',
                );
            }
        } finally {
            if (selectionId === bannerSelectionId.current) {
                setIsPreparingBanner(false);
            }
        }
    }

    const submit = (submission: FormEvent) => {
        submission.preventDefault();
        form.post(updateEvent.url(event.id), { forceFormData: true });
    };
    const heroBannerUrl =
        bannerPreviewUrl ?? (form.data.remove_banner ? null : event.banner_url);

    async function handleCopyLink(): Promise<void> {
        if (event.public_url === null) {
            return;
        }

        setCopyFailed(false);

        if (!(await copyLink(event.public_url))) {
            setCopyFailed(true);
        }
    }

    return (
        <>
            <Head title={event.title} />
            <div className="flex min-h-[calc(100svh-5rem)] w-full min-w-0 flex-col lg:h-full lg:min-h-0 lg:flex-row lg:overflow-hidden">
                <EventManagementSidebar event={event} />
                <main className="min-h-[calc(100svh-5rem)] min-w-0 flex-1 space-y-6 px-4 py-6 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:px-10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Breadcrumbs
                            breadcrumbs={[
                                { title: 'Events', href: myEvents() },
                                {
                                    title: event.title,
                                    href: manageEvent.url(event.id),
                                },
                            ]}
                        />
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                >
                                    <Share2 className="size-4" />
                                    Share
                                    <ChevronDown className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="w-80 p-3"
                            >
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
                                                {copiedText ===
                                                event.public_url ? (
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
                                                Could not copy the link. Please
                                                copy it manually.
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
                    </div>
                    <section className="relative isolate overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-background to-chart-2/10 shadow-sm">
                        {heroBannerUrl ? (
                            <img
                                src={heroBannerUrl}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 size-full object-cover opacity-20"
                            />
                        ) : (
                            <EventBannerPlaceholder />
                        )}
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/75 to-primary/25"
                        />
                        <div className="relative space-y-7 p-5 sm:p-8">
                            <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-start">
                                <div className="min-w-0 space-y-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
                                            {event.event_type ?? 'Event'}
                                        </span>
                                        <span className="rounded-full border bg-background/80 px-3 py-1 text-xs font-medium capitalize">
                                            {event.status}
                                        </span>
                                        <span className="rounded-full border bg-background/80 px-3 py-1 text-xs font-medium capitalize">
                                            {event.visibility}
                                        </span>
                                    </div>
                                    <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
                                        {event.title}
                                    </h1>
                                    {event.description && (
                                        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
                                            {event.description}
                                        </p>
                                    )}
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-5">
                                    <div className="flex flex-wrap items-center justify-end gap-2">
                                        {event.status !== 'draft' && (
                                            <Button
                                                type="button"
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
                                                {event.status === 'archived'
                                                    ? 'Restore as draft'
                                                    : 'Make draft'}
                                            </Button>
                                        )}
                                        {event.public_url && (
                                            <Button variant="outline" asChild>
                                                <a
                                                    href={event.public_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    <ExternalLink className="size-4" />
                                                    View public page
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                    {event.status !== 'archived' && (
                                        <div className="p-4 drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)]">
                                            <EventCountdown
                                                startsAt={event.starts_at}
                                                endsAt={event.ends_at}
                                                className="text-slate-950 [&_span]:text-slate-950"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="grid gap-3 border-t border-border/70 pt-5 sm:grid-cols-2 xl:grid-cols-3">
                                <div className="flex items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                        <CalendarDays className="size-5" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-xs text-muted-foreground">
                                            Date and time
                                        </p>
                                        <p className="truncate text-sm font-medium">
                                            {formatEventDate(event.starts_at)}
                                            <span className="ml-1 text-muted-foreground">
                                                {event.timezone}
                                            </span>
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                        <MapPin className="size-5" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-xs text-muted-foreground">
                                            Location
                                        </p>
                                        <p className="truncate text-sm font-medium">
                                            {event.venue ?? 'Add a location'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 rounded-xl bg-background/65 p-3 backdrop-blur-sm">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                                        <UsersRound className="size-5" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-xs text-muted-foreground">
                                            Capacity
                                        </p>
                                        <p className="truncate text-sm font-medium">
                                            {event.capacity
                                                ? `${event.capacity.toLocaleString()} places`
                                                : 'No capacity limit'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <div className="flex flex-wrap items-center justify-end gap-3">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    aria-label="Edit event options"
                                    title="Edit event options"
                                >
                                    <Pencil className="size-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuLabel>
                                    Edit options
                                </DropdownMenuLabel>
                                {event.can_edit && (
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            setIsEditFormVisible(
                                                (isVisible) => !isVisible,
                                            )
                                        }
                                    >
                                        <FileText className="size-4" />
                                        {isEditFormVisible
                                            ? 'Hide event editor'
                                            : 'Edit event details'}
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator />
                                <DropdownMenuLabel>
                                    Banner image
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                    disabled={isPreparingBanner}
                                    onSelect={() =>
                                        bannerInputRef.current?.click()
                                    }
                                >
                                    <Pencil className="size-4" />
                                    Change banner
                                </DropdownMenuItem>
                                {(event.banner_url || bannerPreviewUrl) && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            disabled={isPreparingBanner}
                                            className="text-destructive focus:text-destructive"
                                            onSelect={() => {
                                                setBannerPreviewUrl(null);
                                                form.setData('banner', null);
                                                form.setData(
                                                    'remove_banner',
                                                    event.banner_url !== null,
                                                );
                                                form.clearErrors('banner');
                                            }}
                                        >
                                            <Trash2 className="size-4" />
                                            {bannerPreviewUrl
                                                ? 'Remove banner'
                                                : 'Remove current banner'}
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <input
                            ref={bannerInputRef}
                            id="banner"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={isPreparingBanner}
                            className="sr-only"
                            onChange={(inputEvent) => {
                                const selectedFile =
                                    inputEvent.currentTarget.files?.[0] ?? null;
                                inputEvent.currentTarget.value = '';
                                void selectBanner(selectedFile);
                            }}
                        />
                        {event.status === 'draft' && event.can_edit && (
                            <>
                                {form.isDirty && (
                                    <p className="text-sm text-muted-foreground">
                                        Save your changes before publishing.
                                    </p>
                                )}
                                <Button
                                    type="button"
                                    disabled={form.processing || form.isDirty}
                                    onClick={() =>
                                        router.post(
                                            publishEvent.url(event.id),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    <Send className="size-4" />
                                    Publish event
                                </Button>
                            </>
                        )}
                    </div>

                    {event.can_edit && isEditFormVisible && (
                        <form onSubmit={submit} className="space-y-6">
                            <section
                                id="event-details"
                                className="grid scroll-mt-36 gap-5 rounded-xl border p-5 sm:grid-cols-2"
                            >
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="title">Event title</Label>
                                    <Input
                                        id="title"
                                        value={form.data.title}
                                        onChange={(e) =>
                                            form.setData(
                                                'title',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    {form.errors.title && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.title}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="description">
                                        Description
                                    </Label>
                                    <textarea
                                        id="description"
                                        rows={5}
                                        value={form.data.description}
                                        onChange={(e) =>
                                            form.setData(
                                                'description',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                    />
                                    {form.errors.description && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.description}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="event-location">Location</Label>
                                    <GoogleLocationPicker
                                        id="event-location"
                                        value={locationAddress}
                                        onChange={setLocationAddress}
                                        onSelect={selectEventLocation}
                                        placeholder="Search for the event location"
                                        initialLocation={
                                            form.data.location_latitude !== null &&
                                            form.data.location_longitude !== null
                                                ? {
                                                      latitude:
                                                          form.data.location_latitude,
                                                      longitude:
                                                          form.data.location_longitude,
                                                  }
                                                : undefined
                                        }
                                    />
                                </div>

                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="venue">Venue</Label>
                                    <Input
                                        id="venue"
                                        value={form.data.venue}
                                        onChange={(event) =>
                                            form.setData(
                                                'venue',
                                                event.target.value,
                                            )
                                        }
                                        placeholder="e.g. Main Auditorium"
                                        maxLength={255}
                                    />
                                    {form.errors.venue && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.venue}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-3 sm:col-span-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <Label>Event venues</Label>
                                            <p className="text-sm text-muted-foreground">
                                                Select the locations available
                                                for this event and its sessions.
                                            </p>
                                        </div>
                                        <Link
                                            href={venuesRoute.index()}
                                            className="text-sm font-medium text-primary hover:underline"
                                        >
                                            Manage venues
                                        </Link>
                                    </div>
                                    {venues.length === 0 ? (
                                        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                            Create venues in Venue Management
                                            before assigning locations.
                                        </p>
                                    ) : (
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {venues.map((venue) => (
                                                <label
                                                    key={venue.id}
                                                    className="flex items-start gap-3 rounded-lg border p-3"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={form.data.venue_ids.includes(
                                                            venue.id,
                                                        )}
                                                        onChange={(change) =>
                                                            form.setData(
                                                                'venue_ids',
                                                                change.target
                                                                    .checked
                                                                    ? [
                                                                          ...form
                                                                              .data
                                                                              .venue_ids,
                                                                          venue.id,
                                                                      ]
                                                                    : form.data.venue_ids.filter(
                                                                          (
                                                                              id,
                                                                          ) =>
                                                                              id !==
                                                                              venue.id,
                                                                      ),
                                                            )
                                                        }
                                                        className="mt-1 accent-green-700"
                                                    />
                                                    <span className="text-sm">
                                                        <span className="block font-medium">
                                                            {venue.name}
                                                        </span>
                                                        <span className="text-muted-foreground capitalize">
                                                            {venue.type}
                                                            {venue.capacity !==
                                                            null
                                                                ? ` · capacity ${venue.capacity}`
                                                                : ''}
                                                        </span>
                                                    </span>
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                    {form.errors.venue_ids && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.venue_ids}
                                        </p>
                                    )}
                                    {form.errors['venue_ids.0'] && (
                                        <p className="text-sm text-destructive">
                                            {form.errors['venue_ids.0']}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="starts_at">Starts at</Label>
                                    <DateTimePicker
                                        id="starts_at"
                                        value={form.data.starts_at}
                                        onChange={(value) =>
                                            form.setData('starts_at', value)
                                        }
                                        timezone={form.data.timezone}
                                        bookings={availabilityBookings}
                                        venueIds={form.data.venue_ids}
                                        venueNames={availabilityVenueNames}
                                        role="start"
                                        counterpartValue={form.data.ends_at}
                                        required
                                    />
                                    {form.errors.starts_at && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.starts_at}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="ends_at">Ends at</Label>
                                    <DateTimePicker
                                        id="ends_at"
                                        value={form.data.ends_at}
                                        onChange={(value) =>
                                            form.setData('ends_at', value)
                                        }
                                        timezone={form.data.timezone}
                                        bookings={availabilityBookings}
                                        venueIds={form.data.venue_ids}
                                        venueNames={availabilityVenueNames}
                                        role="end"
                                        counterpartValue={form.data.starts_at}
                                        clearable
                                    />
                                    {form.errors.ends_at && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.ends_at}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="timezone">Time zone</Label>
                                    <Input
                                        id="timezone"
                                        value={form.data.timezone}
                                        onChange={(e) =>
                                            form.setData(
                                                'timezone',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="e.g. Asia/Manila"
                                        required
                                    />
                                    {form.errors.timezone && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.timezone}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="capacity">Capacity</Label>
                                    <Input
                                        id="capacity"
                                        type="number"
                                        min={1}
                                        value={form.data.capacity}
                                        onChange={(e) =>
                                            form.setData(
                                                'capacity',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="No limit"
                                    />
                                    {form.errors.capacity && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.capacity}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="visibility">
                                        Visibility
                                    </Label>
                                    <Select
                                        value={form.data.visibility}
                                        onValueChange={(value) => {
                                            if (
                                                value === 'public' ||
                                                value === 'private'
                                            ) {
                                                form.setData(
                                                    'visibility',
                                                    value,
                                                );
                                            }
                                        }}
                                    >
                                        <SelectTrigger
                                            id="visibility"
                                            className="w-full"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="public">
                                                Public — shareable event page
                                            </SelectItem>
                                            <SelectItem value="private">
                                                Private — hidden from public
                                                visitors
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    {form.errors.visibility && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.visibility}
                                        </p>
                                    )}
                                </div>
                            </section>

                            <section
                                id="registration-settings"
                                className="scroll-mt-36 space-y-5 rounded-xl border p-5"
                            >
                                <div>
                                    <h2 className="font-semibold">
                                        Registration settings
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Manage attendee approval and custom
                                        questions.
                                    </p>
                                </div>
                                <label className="flex items-start gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={
                                            form.data
                                                .registration_requires_approval
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'registration_requires_approval',
                                                event.target.checked,
                                            )
                                        }
                                        className="mt-0.5 accent-green-700"
                                    />
                                    <span>
                                        Require organizer approval before
                                        confirming a registration
                                    </span>
                                </label>
                                <RegistrationQuestionBuilder
                                    value={form.data.registration_questions}
                                    onChange={(questions) =>
                                        form.setData((data) => ({
                                            ...data,
                                            registration_questions: questions,
                                            clear_registration_questions:
                                                questions.length === 0,
                                        }))
                                    }
                                    error={Object.entries(form.errors)
                                        .filter(([key]) =>
                                            key.startsWith(
                                                'registration_questions',
                                            ),
                                        )
                                        .map(([, message]) => message)
                                        .join(' ')}
                                />
                            </section>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <Button variant="outline" asChild>
                                    <Link href={myEvents()}>Cancel</Link>
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={
                                        form.processing || isPreparingBanner
                                    }
                                >
                                    {isPreparingBanner
                                        ? 'Preparing banner…'
                                        : form.processing
                                          ? 'Saving…'
                                          : 'Save changes'}
                                </Button>
                            </div>
                        </form>
                    )}

                    {canManageStaff && (
                        <section
                            id="event-access"
                            className="scroll-mt-36 space-y-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-6"
                        >
                            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                                <div>
                                    <h2 className="text-lg font-semibold">
                                        Event team
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Choose who can help run this event.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                    <div
                                        className="flex items-center -space-x-2"
                                        aria-label={`${eventStaff.length} people assigned`}
                                    >
                                        {eventStaff
                                            .slice(0, 4)
                                            .map((member) => (
                                                <Avatar
                                                    key={member.id}
                                                    className="size-9 border-2 border-background"
                                                >
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(
                                                            member.name,
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                            ))}
                                        {eventStaff.length > 4 && (
                                            <Avatar className="size-9 border-2 border-background">
                                                <AvatarFallback className="bg-muted text-xs font-medium">
                                                    +{eventStaff.length - 4}
                                                </AvatarFallback>
                                            </Avatar>
                                        )}
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="h-auto gap-2 px-2"
                                        onClick={() => {
                                            inviteEmailRef.current?.focus();
                                            inviteEmailRef.current?.scrollIntoView(
                                                {
                                                    behavior: 'smooth',
                                                    block: 'center',
                                                },
                                            );
                                        }}
                                    >
                                        <Avatar className="size-9 border border-dashed border-primary/40 bg-primary/5">
                                            <AvatarFallback className="bg-transparent text-primary">
                                                <Plus className="size-4" />
                                            </AvatarFallback>
                                        </Avatar>
                                        Add people
                                    </Button>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-end gap-3">
                                <div className="grid min-w-56 flex-1 gap-2">
                                    <Label htmlFor="event-staff-member">
                                        Invite a person
                                    </Label>
                                    <Input
                                        ref={inviteEmailRef}
                                        id="event-staff-member"
                                        type="email"
                                        autoComplete="email"
                                        placeholder="Enter their email address"
                                        value={inviteForm.data.email}
                                        onChange={(change) =>
                                            inviteForm.setData(
                                                'email',
                                                change.target.value,
                                            )
                                        }
                                    />
                                    {inviteForm.errors.email && (
                                        <p className="text-sm text-destructive">
                                            {inviteForm.errors.email}
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-40 gap-2">
                                    <Label htmlFor="event-staff-role">
                                        Event role
                                    </Label>
                                    <Select
                                        value={inviteForm.data.event_role}
                                        onValueChange={(value) => {
                                            if (
                                                value === 'organizer' ||
                                                value === 'staff'
                                            ) {
                                                inviteForm.setData(
                                                    'event_role',
                                                    value,
                                                );
                                            }
                                        }}
                                    >
                                        <SelectTrigger
                                            id="event-staff-role"
                                            className="w-full"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="staff">
                                                Event staff
                                            </SelectItem>
                                            <SelectItem value="organizer">
                                                Event organiser
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button
                                    type="button"
                                    disabled={
                                        inviteForm.processing ||
                                        !inviteForm.data.email
                                    }
                                    onClick={() =>
                                        inviteForm.post(staffRoutes.invite.url(), {
                                            preserveScroll: true,
                                            onSuccess: () =>
                                                inviteForm.reset('email'),
                                        })
                                    }
                                >
                                    <Send className="size-4" />
                                    {inviteForm.processing
                                        ? 'Sending…'
                                        : 'Send invitation'}
                                </Button>
                            </div>
                            <div className="space-y-2 border-t pt-4">
                                <div>
                                    <Label>Event permissions</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Choose the event areas this person can access.
                                    </p>
                                </div>
                                <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                                    {eventPermissionItems.map(({ key, label, icon: Icon }) => {
                                        const selected = inviteForm.data.event_permissions.includes(key);

                                        return (
                                            <Button
                                                key={key}
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-9 justify-between px-2 font-normal"
                                                aria-pressed={selected}
                                                onClick={() =>
                                                    inviteForm.setData(
                                                        'event_permissions',
                                                        selected
                                                            ? inviteForm.data.event_permissions.filter(
                                                                  (permission) => permission !== key,
                                                              )
                                                            : [...inviteForm.data.event_permissions, key],
                                                    )
                                                }
                                            >
                                                <span className="flex items-center gap-2">
                                                    <Icon className="size-4" />
                                                    {label}
                                                </span>
                                                <span
                                                    aria-hidden="true"
                                                    className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                                                        selected
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-input bg-background'
                                                    }`}
                                                >
                                                    {selected && <Check className="size-3" />}
                                                </span>
                                            </Button>
                                        );
                                    })}
                                </div>
                                {inviteForm.errors.event_permissions && (
                                    <p className="text-sm text-destructive">
                                        {inviteForm.errors.event_permissions}
                                    </p>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                                They will receive an organization invitation and
                                be added to this event after accepting it.
                            </p>
                            {eventStaff.length === 0 && (
                                <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                                    Your event team is empty. Add an organizer
                                    or staff member to share the workload.
                                </p>
                            )}
                            {eventStaff.length > 0 && (
                                <div className="overflow-x-auto rounded-xl border">
                                    <table className="w-full min-w-[720px] text-sm">
                                        <thead className="border-b bg-muted/40 text-left">
                                            <tr>
                                                <th className="px-4 py-3 font-medium">Person</th>
                                                <th className="px-4 py-3 font-medium">Role</th>
                                                <th className="px-4 py-3 font-medium">Account permissions</th>
                                                <th className="px-4 py-3 text-right font-medium">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                    {eventStaff.map((member) => (
                                        <tr
                                            key={member.id}
                                            className="bg-background"
                                        >
                                            <td className="px-4 py-3">
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <Avatar className="size-10">
                                                        <AvatarFallback className="bg-primary/10 text-primary">
                                                            {getInitials(
                                                                member.name,
                                                            )}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium">
                                                            {member.name}
                                                        </p>
                                                        <p className="truncate text-sm text-muted-foreground">
                                                            {member.email}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 align-middle">
                                                <span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize">
                                                    {member.role}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 align-middle">
                                                {(() => {
                                                    const draftPermissions = draftPermissionsForMember(member);

                                                    return (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button type="button" variant="ghost" size="sm" className="gap-2">
                                                            Account permissions ({draftPermissions.length})
                                                            <ChevronDown className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="start" className="w-64">
                                                        <DropdownMenuLabel>Event access</DropdownMenuLabel>
                                                        <DropdownMenuSeparator />
                                                        {eventPermissionItems.map(({ key, label, icon: Icon }) => (
                                                            <DropdownMenuCheckboxItem
                                                                key={key}
                                                                checked={draftPermissions.includes(key)}
                                                                onSelect={(selection) =>
                                                                    selection.preventDefault()
                                                                }
                                                                onCheckedChange={() => updateMemberPermission(member, key)}
                                                            >
                                                                <Icon className="size-4" />
                                                                {label}
                                                            </DropdownMenuCheckboxItem>
                                                        ))}
                                                        <DropdownMenuSeparator />
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            className="mt-1 w-full"
                                                            disabled={
                                                                !permissionDrafts[member.id] ||
                                                                savingMemberId !== null
                                                            }
                                                            onClick={() => saveMemberPermissions(member)}
                                                        >
                                                            {savingMemberId === member.id
                                                                ? 'Saving...'
                                                                : 'Save permissions'}
                                                        </Button>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                                    );
                                                })()}
                                            </td>
                                            <td className="px-4 py-3 text-right align-middle">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() =>
                                                        router.delete(
                                                            removeEventStaff.url({
                                                                event: event.id,
                                                                user: member.id,
                                                            }),
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                >
                                                    Remove access
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}
                </main>
            </div>
        </>
    );
}
