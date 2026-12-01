import { Head, Link } from '@inertiajs/react';
import {
    ChartNoAxesCombined,
    Download,
    PhilippinePeso,
    UserRoundCheck,
    UsersRound,
} from 'lucide-react';

import Heading from '@/components/heading';
import { OrganizationShell } from '@/components/organization-shell';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { analytics as organizationAnalytics } from '@/routes/organization';

type Summary = {
    events: number;
    registrations: number;
    confirmedRegistrations: number;
    attendees: number;
    awaitingCheckIn: number;
    attendanceRate: number;
    ticketRevenueCents: number;
};

type MonthlyReportPoint = {
    month: string;
    label: string;
    total: number;
};

type EventPerformance = {
    id: number;
    title: string;
    status: string;
    starts_at: string;
    registrations: number;
    confirmedRegistrations: number;
    attendees: number;
    attendanceRate: number;
    ticketRevenueCents: number;
};

type EventOption = {
    id: number;
    title: string;
    status: string;
    starts_at: string;
};

type Permissions = {
    manageStaff: boolean;
    manageDepartments: boolean;
    manageEventFeatures: boolean;
    viewAnalytics: boolean;
};

function formatCurrency(amountCents: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
        maximumFractionDigits: 2,
    }).format(amountCents / 100);
}

function formatEventDate(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Date unavailable';
    }

    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
        date,
    );
}

function AnalyticsEventSidebar({
    events,
    totalEvents,
    selectedEventId,
}: {
    events: EventOption[];
    totalEvents: number;
    selectedEventId: number | null;
}) {
    return (
        <aside className="w-full shrink-0 border-b bg-card px-4 py-6 md:w-56 md:border-r md:border-b-0 md:py-8">
            <div className="mb-3 flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
                <p className="font-medium">
                    Total events
                </p>
                <p className="font-semibold text-foreground">
                    {totalEvents.toLocaleString()}
                </p>
            </div>
            <nav
                aria-label="Analytics events"
                className="flex gap-1 overflow-x-auto md:max-h-[calc(100svh-14rem)] md:flex-col md:overflow-y-auto"
            >
                {events.map((event) => (
                    <Link
                        key={event.id}
                        href={organizationAnalytics.url({
                            query: { event: event.id },
                        })}
                        aria-current={
                            selectedEventId === event.id ? 'page' : undefined
                        }
                        title={event.title}
                        className={cn(
                            'shrink-0 truncate rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground md:w-full',
                            selectedEventId === event.id &&
                                'bg-accent text-accent-foreground',
                        )}
                    >
                        {event.title}
                    </Link>
                ))}
            </nav>
        </aside>
    );
}

function MonthlyBarChart({
    title,
    description,
    data,
    colorClass,
}: {
    title: string;
    description: string;
    data: MonthlyReportPoint[];
    colorClass: string;
}) {
    const maximum = Math.max(1, ...data.map((point) => point.total));

    return (
        <section className="space-y-4 rounded-xl border p-5">
            <div>
                <h2 className="font-semibold">{title}</h2>
                <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            {data.every((point) => point.total === 0) ? (
                <p className="py-12 text-center text-sm text-muted-foreground">
                    Activity will appear here as your events receive data.
                </p>
            ) : (
                <div
                    role="img"
                    aria-label={`${title}, monthly totals for the last 12 months`}
                    className="grid h-48 grid-cols-12 items-end gap-1 border-b px-1 sm:gap-2"
                >
                    {data.map((point) => (
                        <div
                            key={point.month}
                            title={`${point.label} ${point.month.slice(0, 4)}: ${point.total}`}
                            className="flex h-full min-w-0 flex-col items-center justify-end gap-2"
                        >
                            <span className="text-[10px] text-muted-foreground sm:text-xs">
                                {point.total || ''}
                            </span>
                            <div
                                className={`min-h-1 w-full rounded-t-sm ${colorClass}`}
                                style={{
                                    height: `${Math.max(2, (point.total / maximum) * 75)}%`,
                                }}
                            />
                            <span className="pb-2 text-[9px] text-muted-foreground sm:text-[10px]">
                                {point.label}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export default function OrganizationAnalytics({
    summary,
    registrationTrend,
    checkInTrend,
    eventPerformance,
    events,
    selectedEventId,
    selectedEventTitle,
    exportUrl,
    permissions,
}: {
    summary: Summary;
    registrationTrend: MonthlyReportPoint[];
    checkInTrend: MonthlyReportPoint[];
    eventPerformance: EventPerformance[];
    events: EventOption[];
    selectedEventId: number | null;
    selectedEventTitle: string | null;
    exportUrl: string;
    permissions: Permissions;
}) {
    const metrics = [
        {
            label: 'Total registrations',
            value: summary.registrations.toLocaleString(),
            icon: UsersRound,
            color: 'text-violet-600',
            iconBackground: 'bg-violet-100',
        },
        {
            label: 'Total attendees',
            value: summary.attendees.toLocaleString(),
            icon: UserRoundCheck,
            color: 'text-sky-600',
            iconBackground: 'bg-sky-100',
        },
        {
            label: 'Ticket revenue',
            value: formatCurrency(summary.ticketRevenueCents),
            icon: PhilippinePeso,
            color: 'text-emerald-600',
            iconBackground: 'bg-emerald-100',
        },
        {
            label: 'Attendance rate',
            value: `${summary.attendanceRate}%`,
            icon: ChartNoAxesCombined,
            color: 'text-orange-600',
            iconBackground: 'bg-orange-100',
        },
    ];

    return (
        <>
            <Head title="Reports & Analytics" />
            <OrganizationShell
                permissions={permissions}
                sidebar={
                    <AnalyticsEventSidebar
                        events={events}
                        totalEvents={summary.events}
                        selectedEventId={selectedEventId}
                    />
                }
            >
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading
                        title="Reports & Analytics"
                        description="Organizer reports for registrations, attendance, check-ins, and ticket revenue."
                    />
                    <Button asChild variant="outline">
                        <a href={exportUrl}>
                            <Download className="size-4" />
                            Export CSV
                        </a>
                    </Button>
                </div>

                <section
                    aria-label="Organization report summary"
                    className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                    {metrics.map((metric) => (
                        <article
                            key={metric.label}
                            className="min-w-0 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="truncate text-sm text-muted-foreground">
                                        {metric.label}
                                    </p>
                                    <p className="mt-2 truncate text-2xl font-semibold tracking-tight sm:text-3xl">
                                        {metric.value}
                                    </p>
                                </div>
                                <div
                                    className={cn(
                                        'flex size-10 shrink-0 items-center justify-center rounded-lg',
                                        metric.iconBackground,
                                        metric.color,
                                    )}
                                >
                                    <metric.icon className="size-5" aria-hidden="true" />
                                </div>
                            </div>
                        </article>
                    ))}
                </section>

                <section className="mt-6 grid gap-6 xl:grid-cols-2">
                    <MonthlyBarChart
                        title="Registration trends"
                        description="New registrations by month over the last year."
                        data={registrationTrend}
                        colorClass="bg-chart-1"
                    />
                    <MonthlyBarChart
                        title="Check-in analytics"
                        description="Confirmed attendees checked in each month."
                        data={checkInTrend}
                        colorClass="bg-chart-2"
                    />
                </section>

                <section className="mt-6 rounded-xl border p-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="font-semibold">Attendance report</h2>
                            <p className="text-sm text-muted-foreground">
                                Check-in totals across confirmed registrations.
                            </p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            {summary.awaitingCheckIn.toLocaleString()} confirmed{' '}
                            {summary.awaitingCheckIn === 1
                                ? 'attendee has'
                                : 'attendees have'}{' '}
                            not checked in
                        </p>
                    </div>
                    <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted">
                        <div
                            className="h-full rounded-full bg-chart-2 transition-[width]"
                            style={{
                                width: `${Math.min(100, summary.attendanceRate)}%`,
                            }}
                        />
                    </div>
                    <div className="mt-2 flex justify-between gap-3 text-sm">
                        <span>
                            {summary.attendees.toLocaleString()} checked in
                        </span>
                        <span className="font-semibold">
                            {summary.attendanceRate}% attendance
                        </span>
                    </div>
                </section>

                <section className="mt-6 space-y-4">
                    <div>
                        <h2 className="font-semibold">Event performance</h2>
                        <p className="text-sm text-muted-foreground">
                            {selectedEventTitle
                                ? `Performance for ${selectedEventTitle}.`
                                : 'The 10 events with the most registrations. Export the CSV for the full organizer report.'}
                        </p>
                    </div>
                    {eventPerformance.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            Event performance will appear when events are
                            created.
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full min-w-[48rem] text-left text-sm">
                                <thead className="bg-muted/50 text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            Event
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Registrations
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Attendees
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Attendance
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Ticket revenue
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {eventPerformance.map((event) => (
                                        <tr key={event.id}>
                                            <td className="px-4 py-3">
                                                <p className="font-medium">
                                                    {event.title}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    <span className="capitalize">
                                                        {event.status}
                                                    </span>{' '}
                                                    ·{' '}
                                                    {formatEventDate(
                                                        event.starts_at,
                                                    )}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {event.registrations.toLocaleString()}
                                            </td>
                                            <td className="px-4 py-3">
                                                {event.attendees.toLocaleString()}{' '}
                                                <span className="text-xs text-muted-foreground">
                                                    /{' '}
                                                    {event.confirmedRegistrations.toLocaleString()}{' '}
                                                    confirmed
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                {event.attendanceRate}%
                                            </td>
                                            <td className="px-4 py-3 font-medium">
                                                {formatCurrency(
                                                    event.ticketRevenueCents,
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </OrganizationShell>
        </>
    );
}
