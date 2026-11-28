import { type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { update as updateSchedule } from '@/actions/App/Http/Controllers/EventScheduleController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { myEvents } from '@/routes';

type SpeakerAssignment = {
    name: string;
    affiliation: string;
};

type EventSessionForm = {
    id: number | null;
    title: string;
    description: string;
    starts_at: string;
    ends_at: string;
    track: string;
    capacity: string;
    speakers: SpeakerAssignment[];
};

type EventSchedule = {
    id: number;
    title: string;
    timezone: string;
    starts_at: string;
    sessions: Array<
        Omit<EventSessionForm, 'capacity' | 'speakers'> & {
            capacity: number | null;
            speakers: Array<{
                name: string;
                affiliation: string | null;
            }>;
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

export default function EventSchedulePage({ event }: { event: EventSchedule }) {
    const form = useForm<{ sessions: EventSessionForm[] }>({
        sessions: event.sessions.map((session) => ({
            ...session,
            capacity: session.capacity?.toString() ?? '',
            speakers: session.speakers.map((speaker) => ({
                name: speaker.name,
                affiliation: speaker.affiliation ?? '',
            })),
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
                speakers: [],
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

    function updateSpeaker(
        sessionIndex: number,
        speakerIndex: number,
        key: keyof SpeakerAssignment,
        value: string,
    ): void {
        form.setData(
            'sessions',
            form.data.sessions.map((session, index) =>
                index === sessionIndex
                    ? {
                          ...session,
                          speakers: session.speakers.map((speaker, index) =>
                              index === speakerIndex
                                  ? { ...speaker, [key]: value }
                                  : speaker,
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
                                Schedule &amp; agenda
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {event.title} · times in {event.timezone} ·{' '}
                                {eventDays} event day
                                {eventDays === 1 ? '' : 's'}
                            </p>
                        </div>
                    </div>
                </header>

                <form onSubmit={submit} className="space-y-5">
                    {form.errors.sessions && (
                        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
                            {form.errors.sessions}
                        </p>
                    )}
                    {form.data.sessions.map((session, index) => (
                        <section
                            key={session.id ?? `new-${index}`}
                            className="space-y-5 rounded-xl border p-5"
                        >
                            <header className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="font-semibold">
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
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor={`title-${index}`}>
                                        Session title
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
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor={`description-${index}`}>
                                        Description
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
                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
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
                                <div className="grid gap-2">
                                    <Label htmlFor={`starts-at-${index}`}>
                                        Starts
                                    </Label>
                                    <Input
                                        id={`starts-at-${index}`}
                                        type="datetime-local"
                                        value={session.starts_at}
                                        onChange={(change) =>
                                            updateSession(
                                                index,
                                                'starts_at',
                                                change.target.value,
                                            )
                                        }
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
                                <div className="grid gap-2">
                                    <Label htmlFor={`ends-at-${index}`}>
                                        Ends
                                    </Label>
                                    <Input
                                        id={`ends-at-${index}`}
                                        type="datetime-local"
                                        value={session.ends_at}
                                        onChange={(change) =>
                                            updateSession(
                                                index,
                                                'ends_at',
                                                change.target.value,
                                            )
                                        }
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
                                <div className="grid gap-2">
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
                                <div className="grid gap-2">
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
                            </div>

                            <div className="grid gap-3">
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="font-medium">Speakers</h3>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            updateSession(index, 'speakers', [
                                                ...session.speakers,
                                                { name: '', affiliation: '' },
                                            ])
                                        }
                                    >
                                        <Plus className="size-4" />
                                        Add speaker
                                    </Button>
                                </div>
                                {session.speakers.map(
                                    (speaker, speakerIndex) => (
                                        <div
                                            key={`${index}-${speakerIndex}`}
                                            className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2"
                                        >
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`speaker-${index}-${speakerIndex}`}
                                                >
                                                    Name
                                                </Label>
                                                <Input
                                                    id={`speaker-${index}-${speakerIndex}`}
                                                    value={speaker.name}
                                                    onChange={(change) =>
                                                        updateSpeaker(
                                                            index,
                                                            speakerIndex,
                                                            'name',
                                                            change.target.value,
                                                        )
                                                    }
                                                    maxLength={150}
                                                    required
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`affiliation-${index}-${speakerIndex}`}
                                                >
                                                    Affiliation
                                                </Label>
                                                <Input
                                                    id={`affiliation-${index}-${speakerIndex}`}
                                                    value={speaker.affiliation}
                                                    onChange={(change) =>
                                                        updateSpeaker(
                                                            index,
                                                            speakerIndex,
                                                            'affiliation',
                                                            change.target.value,
                                                        )
                                                    }
                                                    maxLength={150}
                                                />
                                            </div>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="sm:col-span-2 sm:justify-self-start"
                                                onClick={() =>
                                                    updateSession(
                                                        index,
                                                        'speakers',
                                                        session.speakers.filter(
                                                            (_, itemIndex) =>
                                                                itemIndex !==
                                                                speakerIndex,
                                                        ),
                                                    )
                                                }
                                            >
                                                <Trash2 className="size-4" />
                                                Remove speaker
                                            </Button>
                                        </div>
                                    ),
                                )}
                                {form.errors[`sessions.${index}.speakers`] && (
                                    <p className="text-sm text-destructive">
                                        {
                                            form.errors[
                                                `sessions.${index}.speakers`
                                            ]
                                        }
                                    </p>
                                )}
                            </div>
                        </section>
                    ))}

                    <div className="flex flex-wrap gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={addSession}
                        >
                            <Plus className="size-4" />
                            Add session
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Saving…' : 'Save schedule'}
                        </Button>
                    </div>
                </form>
            </main>
        </>
    );
}
