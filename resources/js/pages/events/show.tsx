import { Form, Head } from '@inertiajs/react';
import { store as registerForEvent } from '@/actions/App/Http/Controllers/RegistrationController';
import { EventCountdown } from '@/components/event-countdown';
import type { RegistrationQuestion } from '@/components/registration-question-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type PublicEvent = {
    slug: string;
    title: string;
    organization_name: string | null;
    description: string | null;
    venue: string | null;
    starts_at: string;
    ends_at: string | null;
    timezone: string;
    capacity: number | null;
    registration_count: number;
    registration_open: boolean;
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    event_type: string | null;
    category: string | null;
    banner_url: string | null;
    gallery_urls: string[];
};

function formatEventDate(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: timezone,
    }).format(new Date(value));
}

export default function PublicEvent({ event }: { event: PublicEvent }) {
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

                    <EventCountdown
                        startsAt={event.starts_at}
                        endsAt={event.ends_at}
                        className="rounded-xl bg-green-50 p-4 text-base dark:bg-green-950/40"
                    />

                    <section
                        aria-label="Event registration"
                        className="space-y-5 rounded-xl border p-5"
                    >
                        <div>
                            <h2 className="text-xl font-semibold">
                                Register for this event
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {event.capacity === null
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

                                        <p className="text-sm text-muted-foreground sm:col-span-2">
                                            {event.registration_requires_approval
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
