import { type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { update as updateSchedule } from '@/actions/App/Http/Controllers/EventScheduleController';
import { Button } from '@/components/ui/button';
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
import speakersRoute from '@/routes/organization/speakers';
import venuesRoute from '@/routes/organization/venues';

type EventVenue = {
    id: number;
    name: string;
    type: 'physical' | 'online' | 'hybrid';
    capacity: number | null;
};

type SpeakerProfile = {
    id: number;
    name: string;
    affiliation: string | null;
    biography: string | null;
    photo_url: string | null;
};

type EventSessionForm = {
    id: number | null;
    title: string;
    description: string;
    starts_at: string;
    ends_at: string;
    track: string;
    capacity: string;
    venue_id: number | null;
    speaker_ids: number[];
};

type EventSchedule = {
    id: number;
    title: string;
    timezone: string;
    starts_at: string;
    sessions: Array<
        Omit<EventSessionForm, 'capacity'> & {
            capacity: number | null;
        }
    >;
};

function addHour(value: string): string {
    const date = new Date(`${value}:00Z`);
    date.setUTCHours(date.getUTCHours() + 1);
    const result = date.toISOString();

    return `${result.slice(0, 10)}T${result.slice(11, 16)}`;
}

function formatDay(value: string): string {
    const [year, month, day] = value.split('-').map(Number);

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day)));
}

export default function EventSchedulePage({
    event,
    speakers,
    venues,
    availabilityBookings,
}: {
    event: EventSchedule;
    speakers: SpeakerProfile[];
    venues: EventVenue[];
    availabilityBookings: AvailabilityBooking[];
}) {
    const form = useForm<{ sessions: EventSessionForm[] }>({
        sessions: event.sessions.map((session) => ({
            ...session,
            capacity: session.capacity?.toString() ?? '',
            venue_id: session.venue_id,
        })),
    });

    function submit(submission: FormEvent<HTMLFormElement>): void {
        submission.preventDefault();
        form.put(updateSchedule.url(event.id));
    }

    function addSession(): void {
        const startsAt = event.starts_at;

        form.setData('sessions', [
            ...form.data.sessions,
            {
                id: null,
                title: '',
                description: '',
                starts_at: startsAt,
                ends_at: addHour(startsAt),
                track: '',
                capacity: '',
                venue_id: null,
                speaker_ids: [],
            },
        ]);
    }

    function updateSession<K extends keyof EventSessionForm>(
        index: number,
        key: K,
        value: EventSessionForm[K],
    ): void {
        form.setData(
            'sessions',
            form.data.sessions.map((session, sessionIndex) =>
                sessionIndex === index ? { ...session, [key]: value } : session,
            ),
        );
    }

    function bookingsForSession(index: number): AvailabilityBooking[] {
        return [
            ...availabilityBookings,
            ...form.data.sessions.flatMap((session, sessionIndex) => {
                if (sessionIndex === index || session.venue_id === null) {
                    return [];
                }

                const venue = venues.find(
                    (item) => item.id === session.venue_id,
                );

                return [
                    {
                        venue_id: session.venue_id,
                        venue_name: venue?.name ?? null,
                        starts_at: session.starts_at,
                        ends_at: session.ends_at,
                        timezone: event.timezone,
                    },
                ];
            }),
        ];
    }

    function updateSpeakerAssignment(
        sessionIndex: number,
        speakerId: number,
        checked: boolean,
    ): void {
        form.setData(
            'sessions',
            form.data.sessions.map((session, index) =>
                index === sessionIndex
                    ? {
                          ...session,
                          speaker_ids: checked
                              ? [...session.speaker_ids, speakerId]
                              : session.speaker_ids.filter(
                                    (id) => id !== speakerId,
                                ),
                      }
                    : session,
            ),
        );
    }

    const eventDays = new Set(
        form.data.sessions.map((session) => session.starts_at.slice(0, 10)),
    ).size;

    return (
        <>
            <Head title={`Schedule · ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8">
                <header className="space-y-5">
                    <div className="flex justify-end border-b pb-5">
                        <nav
                            aria-label="Schedule resources"
                            className="flex flex-wrap gap-2"
                        >
                            <Button variant="outline" size="sm" asChild>
                                <Link href={speakersRoute.index()}>
                                    Manage speaker profiles
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={venuesRoute.index()}>
                                    Manage venues
                                </Link>
                            </Button>
                        </nav>
                    </div>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0">
                            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                Schedule &amp; agenda
                            </h1>
                            <p className="mt-1 text-sm break-words text-muted-foreground sm:text-base">
                                {event.title}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-sm">
                            <span className="rounded-md border bg-muted/30 px-3 py-1.5">
                                {form.data.sessions.length}{' '}
                                {form.data.sessions.length === 1
                                    ? 'session'
                                    : 'sessions'}
                            </span>
                            <span className="rounded-md border bg-muted/30 px-3 py-1.5">
                                {eventDays}{' '}
                                {eventDays === 1 ? 'event day' : 'event days'}
                            </span>
                            <span className="rounded-md border bg-muted/30 px-3 py-1.5">
                                Times in {event.timezone}
                            </span>
                        </div>
                    </div>
                </header>

                <form onSubmit={submit} className="space-y-5">
                    {form.errors.sessions && (
                        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
                            {form.errors.sessions}
                        </p>
                    )}
                    {form.data.sessions.length === 0 && (
                        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed bg-muted/20 px-4 py-8 text-center sm:px-8 sm:py-12">
                            <CalendarDays
                                aria-hidden="true"
                                className="size-8 text-muted-foreground"
                            />
                            <div className="grid gap-1">
                                <h2 className="font-semibold">
                                    No sessions scheduled yet
                                </h2>
                                <p className="max-w-md text-sm text-muted-foreground">
                                    Add talks, workshops, or other agenda items
                                    for this event.
                                </p>
                            </div>
                            <Button type="button" onClick={addSession}>
                                <Plus className="size-4" />
                                Add your first session
                            </Button>
                        </div>
                    )}
                    {form.data.sessions.map((session, index) => (
                        <section
                            key={session.id ?? `new-${index}`}
                            className="min-w-0 space-y-5 rounded-xl border p-4 sm:p-5"
                        >
                            <header className="flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <h2 className="font-semibold break-words">
                                        {session.title ||
                                            `Session ${index + 1}`}
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        {session.starts_at
                                            ? formatDay(
                                                  session.starts_at.slice(
                                                      0,
                                                      10,
                                                  ),
                                              )
                                            : 'Choose a session date'}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="shrink-0"
                                    onClick={() =>
                                        form.setData(
                                            'sessions',
                                            form.data.sessions.filter(
                                                (_, sessionIndex) =>
                                                    sessionIndex !== index,
                                            ),
                                        )
                                    }
                                >
                                    <Trash2 className="size-4" />
                                    Remove
                                </Button>
                            </header>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid min-w-0 gap-2 sm:col-span-2">
                                    <Label htmlFor={`title-${index}`}>
                                        Presentation / session title
                                    </Label>
                                    <Input
                                        id={`title-${index}`}
                                        value={session.title}
                                        onChange={(change) =>
                                            updateSession(
                                                index,
                                                'title',
                                                change.target.value,
                                            )
                                        }
                                        maxLength={255}
                                        required
                                    />
                                    {form.errors[`sessions.${index}.title`] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.title`
                                                ]
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-0 gap-2 sm:col-span-2">
                                    <Label htmlFor={`description-${index}`}>
                                        Presentation details
                                    </Label>
                                    <textarea
                                        id={`description-${index}`}
                                        rows={3}
                                        value={session.description}
                                        onChange={(change) =>
                                            updateSession(
                                                index,
                                                'description',
                                                change.target.value,
                                            )
                                        }
                                        maxLength={5000}
                                        className="w-full min-w-0 resize-y rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                    />
                                    {form.errors[
                                        `sessions.${index}.description`
                                    ] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.description`
                                                ]
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-0 gap-2">
                                    <Label htmlFor={`starts-at-${index}`}>
                                        Starts
                                    </Label>
                                    <DateTimePicker
                                        id={`starts-at-${index}`}
                                        value={session.starts_at}
                                        onChange={(value) =>
                                            updateSession(
                                                index,
                                                'starts_at',
                                                value,
                                            )
                                        }
                                        timezone={event.timezone}
                                        bookings={bookingsForSession(index)}
                                        venueIds={[session.venue_id]}
                                        role="start"
                                        counterpartValue={session.ends_at}
                                        required
                                    />
                                    {form.errors[
                                        `sessions.${index}.starts_at`
                                    ] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.starts_at`
                                                ]
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-0 gap-2">
                                    <Label htmlFor={`ends-at-${index}`}>
                                        Ends
                                    </Label>
                                    <DateTimePicker
                                        id={`ends-at-${index}`}
                                        value={session.ends_at}
                                        onChange={(value) =>
                                            updateSession(
                                                index,
                                                'ends_at',
                                                value,
                                            )
                                        }
                                        timezone={event.timezone}
                                        bookings={bookingsForSession(index)}
                                        venueIds={[session.venue_id]}
                                        role="end"
                                        counterpartValue={session.starts_at}
                                        required
                                    />
                                    {form.errors[
                                        `sessions.${index}.ends_at`
                                    ] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.ends_at`
                                                ]
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-0 gap-2">
                                    <Label htmlFor={`track-${index}`}>
                                        Track
                                    </Label>
                                    <Input
                                        id={`track-${index}`}
                                        value={session.track}
                                        onChange={(change) =>
                                            updateSession(
                                                index,
                                                'track',
                                                change.target.value,
                                            )
                                        }
                                        maxLength={100}
                                        placeholder="e.g. Main stage"
                                    />
                                    {form.errors[`sessions.${index}.track`] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.track`
                                                ]
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-0 gap-2">
                                    <Label htmlFor={`capacity-${index}`}>
                                        Session capacity
                                    </Label>
                                    <Input
                                        id={`capacity-${index}`}
                                        type="number"
                                        min="1"
                                        value={session.capacity}
                                        onChange={(change) =>
                                            updateSession(
                                                index,
                                                'capacity',
                                                change.target.value,
                                            )
                                        }
                                        placeholder="No limit"
                                    />
                                    {form.errors[
                                        `sessions.${index}.capacity`
                                    ] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.capacity`
                                                ]
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="grid min-w-0 gap-2">
                                    <Label htmlFor={`venue-${index}`}>
                                        Session venue
                                    </Label>
                                    <Select
                                        value={
                                            session.venue_id?.toString() ??
                                            'none'
                                        }
                                        onValueChange={(value) =>
                                            updateSession(
                                                index,
                                                'venue_id',
                                                value === 'none'
                                                    ? null
                                                    : Number(value),
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id={`venue-${index}`}
                                            className="w-full min-w-0"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                No venue
                                            </SelectItem>
                                            {venues.map((venue) => (
                                                <SelectItem
                                                    key={venue.id}
                                                    value={venue.id.toString()}
                                                >
                                                    {venue.name} · {venue.type}
                                                    {venue.capacity !== null
                                                        ? ` · capacity ${venue.capacity}`
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.errors[
                                        `sessions.${index}.venue_id`
                                    ] && (
                                        <p className="text-sm text-destructive">
                                            {
                                                form.errors[
                                                    `sessions.${index}.venue_id`
                                                ]
                                            }
                                        </p>
                                    )}
                                    <p className="text-xs text-muted-foreground">
                                        A session capacity cannot exceed its
                                        venue’s capacity.
                                    </p>
                                </div>
                            </div>

                            <div className="grid gap-3">
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                    <h3 className="font-medium">Presenters</h3>
                                    <p className="text-sm text-muted-foreground sm:text-right">
                                        Select profiles from your organization
                                        to assign to this presentation.
                                    </p>
                                </div>
                                {speakers.length === 0 ? (
                                    <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                        Create speaker profiles before assigning
                                        presenters.
                                    </p>
                                ) : (
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {speakers.map((speaker) => (
                                            <label
                                                key={speaker.id}
                                                className="flex min-w-0 items-start gap-3 rounded-lg border p-3"
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="mt-1 shrink-0"
                                                    checked={session.speaker_ids.includes(
                                                        speaker.id,
                                                    )}
                                                    onChange={(change) =>
                                                        updateSpeakerAssignment(
                                                            index,
                                                            speaker.id,
                                                            change.target
                                                                .checked,
                                                        )
                                                    }
                                                />
                                                {speaker.photo_url ? (
                                                    <img
                                                        src={speaker.photo_url}
                                                        alt=""
                                                        className="size-10 shrink-0 rounded-full object-cover"
                                                    />
                                                ) : (
                                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                                                        {speaker.name
                                                            .slice(0, 1)
                                                            .toUpperCase()}
                                                    </span>
                                                )}
                                                <span className="min-w-0">
                                                    <span className="block font-medium break-words">
                                                        {speaker.name}
                                                    </span>
                                                    {speaker.affiliation && (
                                                        <span className="block text-sm break-words text-muted-foreground">
                                                            {
                                                                speaker.affiliation
                                                            }
                                                        </span>
                                                    )}
                                                    {speaker.biography && (
                                                        <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
                                                            {speaker.biography}
                                                        </span>
                                                    )}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                                {form.errors[
                                    `sessions.${index}.speaker_ids`
                                ] && (
                                    <p className="text-sm text-destructive">
                                        {
                                            form.errors[
                                                `sessions.${index}.speaker_ids`
                                            ]
                                        }
                                    </p>
                                )}
                            </div>
                        </section>
                    ))}

                    <div className="sticky bottom-0 z-10 -mx-3 flex flex-col gap-2 border-t bg-background/95 px-3 py-3 shadow-lg backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:rounded-xl sm:border sm:px-4 sm:shadow-sm">
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full sm:w-auto"
                            onClick={addSession}
                        >
                            <Plus className="size-4" />
                            Add session
                        </Button>
                        <Button
                            type="submit"
                            className="w-full sm:w-auto"
                            disabled={form.processing}
                        >
                            {form.processing ? 'Saving…' : 'Save schedule'}
                        </Button>
                    </div>
                </form>
            </main>
        </>
    );
}
