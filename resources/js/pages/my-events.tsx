import { useState } from 'react';
import { Head } from '@inertiajs/react';
import { CalendarDays, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type EventItem = {
    id: number;
    title: string;
    status: string;
    starts_at: string;
    custom_type: string | null;
    type: {
        name: string;
        category: {
            name: string;
            color: string;
        } | null;
    } | null;
};

type PaginatedEvents = {
    data: EventItem[];
};

export default function MyEvents({ events }: { events: PaginatedEvents }) {
    const [activeFilter, setActiveFilter] = useState<'all' | 'draft'>('all');
    const draftCount = events.data.filter(
        (event) => event.status.toLowerCase() === 'draft',
    ).length;
    const visibleEvents =
        activeFilter === 'draft'
            ? events.data.filter(
                  (event) => event.status.toLowerCase() === 'draft',
              )
            : events.data;

    return (
        <>
            <Head title="My events" />
            <div className="flex min-h-[calc(100svh-5rem)] w-full flex-col md:flex-row">
                <aside className="w-full shrink-0 border-b border-green-100 bg-green-50/40 px-4 py-6 md:w-48 md:border-r md:border-b-0 md:py-8 dark:border-zinc-800 dark:bg-zinc-950/40">
                    <h2 className="mb-3 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Event list
                    </h2>
                    <nav
                        aria-label="My events"
                        className="flex gap-1 overflow-x-auto md:flex-col"
                    >
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-pressed={activeFilter === 'all'}
                            onClick={() => setActiveFilter('all')}
                            className={cn(
                                'w-full justify-start',
                                activeFilter === 'all' &&
                                    'bg-green-100 text-green-900 hover:bg-green-100 dark:bg-green-950 dark:text-green-100 dark:hover:bg-green-950',
                            )}
                        >
                            <CalendarDays className="size-4 shrink-0" />
                            <span>All events</span>
                            <span className="ml-auto text-xs text-muted-foreground">
                                {events.data.length}
                            </span>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-pressed={activeFilter === 'draft'}
                            onClick={() => setActiveFilter('draft')}
                            className={cn(
                                'w-full justify-start',
                                activeFilter === 'draft' &&
                                    'bg-green-100 text-green-900 hover:bg-green-100 dark:bg-green-950 dark:text-green-100 dark:hover:bg-green-950',
                            )}
                        >
                            <FileText className="size-4 shrink-0" />
                            <span>Drafts</span>
                            <span className="ml-auto text-xs text-muted-foreground">
                                {draftCount}
                            </span>
                        </Button>
                    </nav>
                </aside>

                <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-16">
                    <header>
                        <h1 className="text-3xl font-bold tracking-tight">
                            My events
                        </h1>
                        <p className="mt-1 text-muted-foreground">
                            Review and manage your saved events.
                        </p>
                    </header>

                    <section aria-label="Events" className="mt-8 min-w-0">
                        {visibleEvents.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-10 text-center">
                                <p className="font-medium">
                                    {activeFilter === 'draft'
                                        ? 'No drafts found'
                                        : 'No events yet'}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {activeFilter === 'draft'
                                        ? 'Your saved drafts will appear here.'
                                        : 'Your events will appear here.'}
                                </p>
                            </div>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {visibleEvents.map((event) => (
                                    <article
                                        key={event.id}
                                        className="rounded-xl border p-5 shadow-sm"
                                        style={{
                                            borderTopColor:
                                                event.type?.category?.color ??
                                                '#94a3b8',
                                            borderTopWidth: 4,
                                        }}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <h2 className="font-semibold">
                                                {event.title}
                                            </h2>
                                            <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800 capitalize">
                                                {event.status}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            {event.custom_type ??
                                                event.type?.name ??
                                                'Event'}
                                        </p>
                                        {event.starts_at && (
                                            <p className="mt-3 text-sm">
                                                {new Date(
                                                    event.starts_at,
                                                ).toLocaleString()}
                                            </p>
                                        )}
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                </main>
            </div>
        </>
    );
}
