import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import {
    show as showEvent,
    update as updateEvent,
} from '@/actions/App/Http/Controllers/EventController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    RegistrationQuestionBuilder,
    type RegistrationQuestion,
} from '@/components/registration-question-builder';
import { myEvents } from '@/routes';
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
    const [selectedRole, setSelectedRole] = useState<'organizer' | 'staff'>(
        'staff',
    );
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

    const submit = (submission: FormEvent) => {
        submission.preventDefault();
        form.post(updateEvent.url(event.id), { forceFormData: true });
    };

    return (
        <>
            <Head title={`Edit ${event.title}`} />
            <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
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
                    {event.status === 'published' &&
                        event.visibility === 'public' && (
                            <Button variant="outline" asChild>
                                <Link
                                    href={showEvent.url({
                                        event: { slug: event.slug },
                                    })}
                                >
                                    View public page
                                </Link>
                            </Button>
                        )}
                </header>

                {canManageStaff && (
                    <section className="space-y-4 rounded-xl border p-5">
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

                <form onSubmit={submit} className="space-y-6">
                    <section className="grid gap-5 rounded-xl border p-5 sm:grid-cols-2">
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

                    <section className="space-y-5 rounded-xl border p-5">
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

                    <section className="space-y-5 rounded-xl border p-5">
                        <div>
                            <h2 className="font-semibold">Event media</h2>
                            <p className="text-sm text-muted-foreground">
                                Upload JPG, PNG, or WebP images up to 5 MB each.
                            </p>
                        </div>

                        {event.banner_url && !form.data.remove_banner && (
                            <img
                                src={event.banner_url}
                                alt={`${event.title} banner`}
                                className="max-h-64 w-full rounded-lg object-cover"
                            />
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="banner">Replace banner</Label>
                            <Input
                                id="banner"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) =>
                                    form.setData(
                                        'banner',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                            {form.errors.banner && (
                                <p className="text-sm text-destructive">
                                    {form.errors.banner}
                                </p>
                            )}
                        </div>
                        {event.banner_url && (
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data.remove_banner}
                                    onChange={(e) =>
                                        form.setData(
                                            'remove_banner',
                                            e.target.checked,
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

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button variant="outline" asChild>
                            <Link href={myEvents()}>Cancel</Link>
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Saving…' : 'Save changes'}
                        </Button>
                    </div>
                </form>
            </main>
        </>
    );
}
