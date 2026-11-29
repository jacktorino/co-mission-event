import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Copy, ExternalLink, Pencil, QrCode } from 'lucide-react';
import { update as updateEvent } from '@/actions/App/Http/Controllers/EventController';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    RegistrationQuestionBuilder,
    type RegistrationQuestion,
} from '@/components/registration-question-builder';
import { myEvents } from '@/routes';
import { useClipboard } from '@/hooks/use-clipboard';
import venuesRoute from '@/routes/organization/venues';
import {
    update as updateEventStaff,
    destroy as removeEventStaff,
} from '@/routes/events/staff';

type EventVenue = {
    id: number;
    name: string;
    type: 'physical' | 'online' | 'hybrid';
    capacity: number | null;
};

type EventDetails = {
    id: number;
    slug: string;
    title: string;
    description: string | null;
    venue: string | null;
    venue_ids: number[];
    starts_at: string;
    ends_at: string | null;
    capacity: number | null;
    timezone: string;
    visibility: 'public' | 'private';
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    clear_registration_questions: boolean;
    status: string;
    public_url: string | null;
    public_qr_code_url: string | null;
    event_type: string | null;
    banner_url: string | null;
    gallery_urls: string[];
};

type EventFormData = {
    title: string;
    description: string;
    venue: string;
    starts_at: string;
    ends_at: string;
    capacity: string;
    timezone: string;
    visibility: 'public' | 'private';
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    clear_registration_questions: boolean;
    banner: File | null;
    gallery: File[];
    remove_banner: boolean;
    remove_gallery: boolean;
    _method: 'put';
    venue_ids: number[];
};

type EventStaffMember = {
    id: number;
    name: string;
    email: string;
    role: 'organizer' | 'staff';
};

type OrganizationStaffMember = Omit<EventStaffMember, 'role'>;

const bannerUploadTargetSize = 1_700_000;
const bannerMaximumSourceSize = 25 * 1024 * 1024;

async function prepareBannerUpload(file: File): Promise<File> {
    if (file.size > bannerMaximumSourceSize) {
        throw new Error('Choose a banner smaller than 25 MB.');
    }

    if (file.size <= bannerUploadTargetSize) {
        return file;
    }

    const objectUrl = URL.createObjectURL(file);

    try {
        const image = new Image();
        image.src = objectUrl;
        await image.decode();

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        if (!context) {
            throw new Error('This image could not be prepared for upload.');
        }

        let scale = Math.min(
            1,
            2560 / Math.max(image.naturalWidth, image.naturalHeight),
        );

        for (let resizeAttempt = 0; resizeAttempt < 5; resizeAttempt += 1) {
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(
                1,
                Math.round(image.naturalHeight * scale),
            );
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            for (const quality of [0.9, 0.84, 0.78, 0.72, 0.66]) {
                const blob = await new Promise<Blob>((resolve, reject) => {
                    canvas.toBlob(
                        (result) => {
                            if (result) {
                                resolve(result);
                            } else {
                                reject(
                                    new Error(
                                        'This image could not be prepared for upload.',
                                    ),
                                );
                            }
                        },
                        'image/webp',
                        quality,
                    );
                });

                if (blob.size <= bannerUploadTargetSize) {
                    const baseName = file.name.replace(/\.[^.]+$/, '');

                    return new File(
                        [blob],
                        `${baseName || 'event-banner'}.webp`,
                        {
                            type: 'image/webp',
                            lastModified: Date.now(),
                        },
                    );
                }
            }

            scale *= 0.82;
        }

        throw new Error(
            'This banner could not be reduced enough to upload. Choose a smaller image.',
        );
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export default function EditEvent({
    event,
    venues,
    eventStaff,
    organizationStaff,
    canManageStaff,
}: {
    event: EventDetails;
    venues: EventVenue[];
    eventStaff: EventStaffMember[];
    organizationStaff: OrganizationStaffMember[];
    canManageStaff: boolean;
}) {
    const [selectedStaffId, setSelectedStaffId] = useState('');
    const [isQrDialogOpen, setIsQrDialogOpen] = useState(false);
    const [copiedText, copyText] = useClipboard();
    const [selectedRole, setSelectedRole] = useState<'organizer' | 'staff'>(
        'staff',
    );
    const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(
        null,
    );
    const [isPreparingBanner, setIsPreparingBanner] = useState(false);
    const bannerInputRef = useRef<HTMLInputElement>(null);
    const bannerSelectionId = useRef(0);
    const form = useForm<EventFormData>({
        title: event.title,
        description: event.description ?? '',
        venue: event.venue ?? '',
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
        gallery: [],
        remove_banner: false,
        remove_gallery: false,
        _method: 'put',
    });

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
            const preparedBanner = await prepareBannerUpload(file);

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

    return (
        <>
            <Head title={`Edit ${event.title}`} />
            <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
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
                                Edit event
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {event.event_type ?? 'Event'} ·{' '}
                                <span className="capitalize">
                                    {event.status}
                                </span>
                            </p>
                        </div>
                    </div>
                    {event.public_url && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void copyText(event.public_url!)}
                            >
                                <Copy className="size-4" />
                                {copiedText === event.public_url
                                    ? 'Link copied'
                                    : 'Copy link'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsQrDialogOpen(true)}
                            >
                                <QrCode className="size-4" />
                                QR code
                            </Button>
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
                        </div>
                    )}
                </header>

                <Dialog open={isQrDialogOpen} onOpenChange={setIsQrDialogOpen}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Share your event</DialogTitle>
                        </DialogHeader>
                        {event.public_qr_code_url && event.public_url && (
                            <div className="grid justify-items-center gap-4">
                                <img
                                    src={event.public_qr_code_url}
                                    alt={`QR code linking to ${event.title}`}
                                    className="size-64 rounded-lg border bg-white p-3"
                                />
                                <p className="w-full break-all text-center text-sm text-muted-foreground">
                                    {event.public_url}
                                </p>
                            </div>
                        )}
                        <DialogFooter>
                            {event.public_qr_code_url && (
                                <Button variant="outline" asChild>
                                    <a
                                        href={event.public_qr_code_url}
                                        download={`${event.slug}-qr.svg`}
                                    >
                                        Download QR code
                                    </a>
                                </Button>
                            )}
                            <Button
                                type="button"
                                onClick={() => void copyText(event.public_url ?? '')}
                            >
                                <Copy className="size-4" />
                                {copiedText === event.public_url
                                    ? 'Link copied'
                                    : 'Copy event link'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                <nav
                    aria-label="Edit event sections"
                    className="sticky top-16 z-20 flex flex-wrap gap-2 rounded-xl border bg-background/95 p-3 shadow-sm backdrop-blur"
                >
                    <a
                        href="#event-media"
                        className="rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-accent"
                    >
                        Banner &amp; gallery
                    </a>
                    <a
                        href="#event-details"
                        className="rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-accent"
                    >
                        Event details
                    </a>
                    <a
                        href="#registration-settings"
                        className="rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-accent"
                    >
                        Registration
                    </a>
                    {canManageStaff && (
                        <a
                            href="#event-access"
                            className="rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-accent"
                        >
                            Event access
                        </a>
                    )}
                </nav>

                <form onSubmit={submit} className="space-y-6">
                    <section
                        id="event-media"
                        className="scroll-mt-36 space-y-5 rounded-xl border p-5"
                    >
                        <div>
                            <h2 className="text-lg font-semibold">
                                Banner and gallery
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Choose a JPG, PNG, or WebP banner. Large images
                                are optimized automatically before upload.
                            </p>
                        </div>

                        <div className="relative h-48 overflow-hidden rounded-xl bg-muted sm:h-64">
                            {bannerPreviewUrl ? (
                                <img
                                    src={bannerPreviewUrl}
                                    alt="Preview of the new event banner"
                                    className="size-full object-cover object-center"
                                />
                            ) : event.banner_url && !form.data.remove_banner ? (
                                <img
                                    src={event.banner_url}
                                    alt={`${event.title} banner`}
                                    className="size-full object-cover object-center"
                                />
                            ) : (
                                <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                                    No banner selected
                                </div>
                            )}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/10"
                            />
                            <p className="absolute right-16 bottom-4 left-4 truncate text-sm font-medium text-white drop-shadow">
                                {isPreparingBanner
                                    ? 'Preparing banner preview…'
                                    : bannerPreviewUrl
                                      ? `Preview: ${form.data.banner?.name ?? 'New banner'}`
                                      : event.banner_url &&
                                          !form.data.remove_banner
                                        ? 'Current event banner'
                                        : 'Choose a banner image'}
                            </p>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="outline"
                                        aria-label="Choose banner image"
                                        disabled={isPreparingBanner}
                                        className="absolute top-3 right-3 z-10 border-white/40 bg-black/45 text-white shadow-md backdrop-blur-md hover:bg-black/65 hover:text-white"
                                        onClick={() =>
                                            bannerInputRef.current?.click()
                                        }
                                    >
                                        <Pencil />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    Choose or replace banner
                                </TooltipContent>
                            </Tooltip>
                        </div>
                        <Input
                            ref={bannerInputRef}
                            id="banner"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            aria-label="Choose banner image"
                            onChange={(change) => {
                                const selectedFile =
                                    change.target.files?.[0] ?? null;
                                change.target.value = '';
                                void selectBanner(selectedFile);
                            }}
                        />
                        {bannerPreviewUrl && (
                            <p className="text-sm text-emerald-800 dark:text-emerald-300">
                                New banner preview. Save changes to apply it.
                            </p>
                        )}
                        {form.errors.banner && (
                            <p className="text-sm text-destructive">
                                {form.errors.banner}
                            </p>
                        )}
                        {event.banner_url && !bannerPreviewUrl && (
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data.remove_banner}
                                    onChange={(change) =>
                                        form.setData(
                                            'remove_banner',
                                            change.target.checked,
                                        )
                                    }
                                />
                                Remove current banner
                            </label>
                        )}

                        {event.gallery_urls.length > 0 && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {event.gallery_urls.map((url) => (
                                    <img
                                        key={url}
                                        src={url}
                                        alt={`${event.title} gallery image`}
                                        className="aspect-square size-full rounded-lg object-cover"
                                    />
                                ))}
                            </div>
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="gallery">
                                Replace gallery (up to 10 images)
                            </Label>
                            <Input
                                id="gallery"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                onChange={(e) =>
                                    form.setData(
                                        'gallery',
                                        Array.from(e.target.files ?? []),
                                    )
                                }
                            />
                            {form.errors.gallery && (
                                <p className="text-sm text-destructive">
                                    {form.errors.gallery}
                                </p>
                            )}
                            {form.errors['gallery.0'] && (
                                <p className="text-sm text-destructive">
                                    {form.errors['gallery.0']}
                                </p>
                            )}
                        </div>
                        {event.gallery_urls.length > 0 && (
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data.remove_gallery}
                                    onChange={(e) =>
                                        form.setData(
                                            'remove_gallery',
                                            e.target.checked,
                                        )
                                    }
                                />
                                Remove current gallery
                            </label>
                        )}
                    </section>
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
                                    form.setData('title', e.target.value)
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
                            <Label htmlFor="description">Description</Label>
                            <textarea
                                id="description"
                                rows={5}
                                value={form.data.description}
                                onChange={(e) =>
                                    form.setData('description', e.target.value)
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
                            <Label htmlFor="venue">Location</Label>
                            <Input
                                id="venue"
                                value={form.data.venue}
                                onChange={(e) =>
                                    form.setData('venue', e.target.value)
                                }
                                placeholder="Venue or event address"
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
                                        Select the locations available for this
                                        event and its sessions.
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
                                    Create venues in Venue Management before
                                    assigning locations.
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
                                                        change.target.checked
                                                            ? [
                                                                  ...form.data
                                                                      .venue_ids,
                                                                  venue.id,
                                                              ]
                                                            : form.data.venue_ids.filter(
                                                                  (id) =>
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
                                                    {venue.capacity !== null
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
                            <Input
                                id="starts_at"
                                type="datetime-local"
                                value={form.data.starts_at}
                                onChange={(e) =>
                                    form.setData('starts_at', e.target.value)
                                }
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
                            <Input
                                id="ends_at"
                                type="datetime-local"
                                value={form.data.ends_at}
                                onChange={(e) =>
                                    form.setData('ends_at', e.target.value)
                                }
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
                                    form.setData('timezone', e.target.value)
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
                                    form.setData('capacity', e.target.value)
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
                            <Label htmlFor="visibility">Visibility</Label>
                            <select
                                id="visibility"
                                value={form.data.visibility}
                                onChange={(e) =>
                                    form.setData(
                                        'visibility',
                                        e.target.value as 'public' | 'private',
                                    )
                                }
                                className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                            >
                                <option value="public">
                                    Public — shareable event page
                                </option>
                                <option value="private">
                                    Private — hidden from public visitors
                                </option>
                            </select>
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
                                Manage attendee approval and custom questions.
                            </p>
                        </div>
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={
                                    form.data.registration_requires_approval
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
                                Require organizer approval before confirming a
                                registration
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
                                    key.startsWith('registration_questions'),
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
                            disabled={form.processing || isPreparingBanner}
                        >
                            {isPreparingBanner
                                ? 'Preparing banner…'
                                : form.processing
                                  ? 'Saving…'
                                  : 'Save changes'}
                        </Button>
                    </div>
                </form>

                {canManageStaff && (
                    <section
                        id="event-access"
                        className="scroll-mt-36 space-y-4 rounded-xl border p-5"
                    >
                        <div>
                            <h2 className="font-semibold">Event access</h2>
                            <p className="text-sm text-muted-foreground">
                                Assign organizers to manage this event or staff
                                to handle check-in.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="grid min-w-56 flex-1 gap-2">
                                <Label htmlFor="event-staff-member">
                                    Organization member
                                </Label>
                                <select
                                    id="event-staff-member"
                                    value={selectedStaffId}
                                    onChange={(change) =>
                                        setSelectedStaffId(change.target.value)
                                    }
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="">Select a member</option>
                                    {organizationStaff.map((member) => (
                                        <option
                                            key={member.id}
                                            value={member.id}
                                        >
                                            {member.name} ({member.email})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="event-staff-role">
                                    Event role
                                </Label>
                                <select
                                    id="event-staff-role"
                                    value={selectedRole}
                                    onChange={(change) =>
                                        setSelectedRole(
                                            change.target.value as
                                                | 'organizer'
                                                | 'staff',
                                        )
                                    }
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="staff">Event staff</option>
                                    <option value="organizer">
                                        Event organiser
                                    </option>
                                </select>
                            </div>
                            <Button
                                type="button"
                                disabled={!selectedStaffId}
                                onClick={() => {
                                    if (!selectedStaffId) return;

                                    router.put(
                                        updateEventStaff.url({
                                            event: event.id,
                                            user: Number(selectedStaffId),
                                        }),
                                        { role: selectedRole },
                                        {
                                            preserveScroll: true,
                                            onSuccess: () =>
                                                setSelectedStaffId(''),
                                        },
                                    );
                                }}
                            >
                                Assign access
                            </Button>
                        </div>
                        {organizationStaff.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                Invite organization staff before assigning event
                                access.
                            </p>
                        )}
                        {eventStaff.length > 0 && (
                            <ul className="divide-y rounded-lg border">
                                {eventStaff.map((member) => (
                                    <li
                                        key={member.id}
                                        className="flex flex-wrap items-center justify-between gap-3 p-3"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {member.name}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {member.email}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-sm capitalize">
                                                {member.role}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    router.delete(
                                                        removeEventStaff.url({
                                                            event: event.id,
                                                            user: member.id,
                                                        }),
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                Remove access
                                            </Button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}
            </main>
        </>
    );
}
