import { Head } from '@inertiajs/react';
import { EventCountdown } from '@/components/event-countdown';

type PublicEvent = {
    title: string;
    organization_name: string | null;
    description: string | null;
    venue: string | null;
    starts_at: string;
    ends_at: string | null;
    timezone: string;
    capacity: number | null;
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
