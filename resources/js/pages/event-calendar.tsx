import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    Clock3,
    MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { eventCalendar } from '@/routes';

type CalendarEvent = {
    id: number;
    title: string;
    status: 'draft' | 'published' | 'archived';
    starts_at: string;
    ends_at: string | null;
    timezone: string;
    start_date: string;
    end_date: string;
    venue: string | null;
    category_color: string | null;
};

type CalendarDay = {
    key: string;
    day: number;
    isCurrentMonth: boolean;
};

function dateKey(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function shiftMonth(month: string, delta: number): string {
    const [year, monthNumber] = month.split('-').map(Number);

    return new Date(Date.UTC(year, monthNumber - 1 + delta, 1))
        .toISOString()
        .slice(0, 7);
}

function getCalendarDays(month: string): CalendarDay[] {
    const [year, monthNumber] = month.split('-').map(Number);
    const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1));
    const offset = firstDay.getUTCDay();
    const monthLength = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const totalCells = Math.ceil((offset + monthLength) / 7) * 7;

    return Array.from({ length: totalCells }, (_, index) => {
        const date = new Date(
            Date.UTC(year, monthNumber - 1, 1 - offset + index),
        );

        return {
            key: dateKey(date),
            day: date.getUTCDate(),
            isCurrentMonth: date.getUTCMonth() === monthNumber - 1,
        };
    });
}

function formatMonth(month: string): string {
    const [year, monthNumber] = month.split('-').map(Number);

    return new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function formatTime(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: timezone,
    }).format(new Date(value));
}

function findConflicts(events: CalendarEvent[]): Map<number, string[]> {
    const conflicts = new Map<number, string[]>();

    events.forEach((event) => {
        const eventStart = new Date(event.starts_at).getTime();
        const eventEnd = event.ends_at
            ? new Date(event.ends_at).getTime()
            : eventStart + 60 * 60 * 1000;

        events.forEach((otherEvent) => {
            if (event.id === otherEvent.id) {
                return;
            }

            const otherStart = new Date(otherEvent.starts_at).getTime();
            const otherEnd = otherEvent.ends_at
                ? new Date(otherEvent.ends_at).getTime()
                : otherStart + 60 * 60 * 1000;

            if (eventStart < otherEnd && otherStart < eventEnd) {
                conflicts.set(event.id, [
                    ...(conflicts.get(event.id) ?? []),
                    otherEvent.title,
                ]);
            }
        });
    });

    return conflicts;
}

export default function EventCalendar({
    month,
    events,
}: {
    month: string;
    events: CalendarEvent[];
}) {
    const days = getCalendarDays(month);
    const conflicts = findConflicts(events);
    const [year, monthNumber] = month.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const availableDays = Array.from({ length: daysInMonth }, (_, index) => {
        const dayKey = dateKey(
            new Date(Date.UTC(year, monthNumber - 1, index + 1)),
        );

        return !events.some(
            (event) => event.start_date <= dayKey && event.end_date >= dayKey,
        );
    }).filter(Boolean).length;
    const conflictCount = events.filter((event) =>
        conflicts.has(event.id),
    ).length;
    const weekdays = Array.from({ length: 7 }, (_, index) =>
        new Intl.DateTimeFormat(undefined, {
            weekday: 'short',
            timeZone: 'UTC',
        }).format(new Date(Date.UTC(2024, 0, 7 + index))),
    );

    return (
        <>
            <Head title="Events calendar" />
            <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                            <CalendarDays className="size-4" />
                            Events
                        </p>
                        <h1 className="mt-1 text-3xl font-bold tracking-tight">
                            Calendar
                        </h1>
                        <p className="mt-1 text-muted-foreground">
                            Review event schedules, overlaps, and open days.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button asChild size="icon" variant="outline">
                            <Link
                                href={eventCalendar({
                                    query: { month: shiftMonth(month, -1) },
                                })}
                                aria-label="Previous month"
                            >
                                <ChevronLeft />
                            </Link>
                        </Button>
                        <p className="min-w-36 text-center text-lg font-semibold">
                            {formatMonth(month)}
                        </p>
                        <Button asChild size="icon" variant="outline">
                            <Link
                                href={eventCalendar({
                                    query: { month: shiftMonth(month, 1) },
                                })}
                                aria-label="Next month"
                            >
                                <ChevronRight />
                            </Link>
                        </Button>
                        <Button asChild variant="outline">
                            <Link href={eventCalendar()}>This month</Link>
                        </Button>
                    </div>
                </header>

                <section
                    aria-label="Calendar summary"
                    className="grid gap-3 sm:grid-cols-3"
                >
                    <article className="rounded-xl border bg-card p-4">
                        <p className="text-sm text-muted-foreground">
                            Events this month
                        </p>
                        <p className="mt-1 text-2xl font-semibold">
                            {events.length}
                        </p>
                    </article>
                    <article className="rounded-xl border bg-card p-4">
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <AlertTriangle className="size-4 text-amber-600" />
                            Events with time conflicts
                        </p>
                        <p className="mt-1 text-2xl font-semibold">
                            {conflictCount}
                        </p>
                    </article>
                    <article className="rounded-xl border bg-card p-4">
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <CircleCheck className="size-4 text-emerald-700" />
                            Available days
                        </p>
                        <p className="mt-1 text-2xl font-semibold">
                            {availableDays}
                        </p>
                    </article>
                </section>

                <section className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                        <h2 className="font-semibold">{formatMonth(month)}</h2>
                        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-emerald-600" />
                                Available
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-amber-500" />
                                Time conflict
                            </span>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <div className="min-w-[760px]">
                            <div className="grid grid-cols-7 border-b bg-muted/30">
                                {weekdays.map((weekday) => (
                                    <div
                                        key={weekday}
                                        className="px-3 py-2 text-center text-xs font-semibold text-muted-foreground"
                                    >
                                        {weekday}
                                    </div>
                                ))}
                            </div>
                            <div className="grid grid-cols-7">
                                {days.map((day) => {
                                    const dayEvents = day.isCurrentMonth
                                        ? events.filter(
                                              (event) =>
                                                  event.start_date <= day.key &&
                                                  event.end_date >= day.key,
                                          )
                                        : [];
                                    const dayHasConflicts = dayEvents.some(
                                        (event) => conflicts.has(event.id),
                                    );

                                    return (
                                        <div
                                            key={day.key}
                                            className={cn(
                                                'min-h-32 border-r border-b p-2 last:border-r-0',
                                                !day.isCurrentMonth &&
                                                    'bg-muted/20 text-muted-foreground/60',
                                            )}
                                        >
                                            <div className="mb-2 flex items-center justify-between gap-1">
                                                <span className="text-sm font-medium">
                                                    {day.day}
                                                </span>
                                                {day.isCurrentMonth &&
                                                    (dayHasConflicts ? (
                                                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                                                            Conflict
                                                        </span>
                                                    ) : dayEvents.length ===
                                                      0 ? (
                                                        <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                                            Available
                                                        </span>
                                                    ) : null)}
                                            </div>
                                            <div className="space-y-1.5">
                                                {dayEvents.map((event) => {
                                                    const overlappingTitles =
                                                        conflicts.get(event.id);

                                                    return (
                                                        <article
                                                            key={event.id}
                                                            title={
                                                                overlappingTitles
                                                                    ? `Overlaps with ${overlappingTitles.join(', ')}`
                                                                    : event.title
                                                            }
                                                            className={cn(
                                                                'rounded-md border-l-2 bg-muted/50 px-2 py-1.5 text-xs',
                                                                overlappingTitles &&
                                                                    'bg-amber-50 dark:bg-amber-950/40',
                                                            )}
                                                            style={{
                                                                borderLeftColor:
                                                                    overlappingTitles
                                                                        ? '#d97706'
                                                                        : (event.category_color ??
                                                                          '#64748b'),
                                                            }}
                                                        >
                                                            <p className="truncate font-medium">
                                                                {event.title}
                                                            </p>
                                                            <p className="mt-0.5 flex items-center gap-1 truncate text-muted-foreground">
                                                                <Clock3 className="size-3 shrink-0" />
                                                                {formatTime(
                                                                    event.starts_at,
                                                                    event.timezone,
                                                                )}
                                                                {event.venue && (
                                                                    <>
                                                                        <MapPin className="ml-1 size-3 shrink-0" />
                                                                        <span className="truncate">
                                                                            {
                                                                                event.venue
                                                                            }
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </p>
                                                            {overlappingTitles && (
                                                                <p className="mt-1 truncate font-medium text-amber-800 dark:text-amber-200">
                                                                    Overlaps:{' '}
                                                                    {overlappingTitles.join(
                                                                        ', ',
                                                                    )}
                                                                </p>
                                                            )}
                                                        </article>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}
