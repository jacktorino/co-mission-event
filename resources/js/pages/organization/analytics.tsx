import { Head } from '@inertiajs/react';
import { OrganizationShell } from '@/components/organization-shell';
import Heading from '@/components/heading';

type Summary = {
    events: number;
    publishedEvents: number;
    draftEvents: number;
    members: number;
    departments: number;
    registrations: number;
    checkedIn: number;
};

type RecentEvent = {
    id: number;
    title: string;
    status: string;
    starts_at: string;
    registrations_count: number;
};

type Permissions = {
    manageStaff: boolean;
    manageDepartments: boolean;
    viewAnalytics: boolean;
};

export default function OrganizationAnalytics({
    summary,
    recentEvents,
    eventsByStatus,
    permissions,
}: {
    summary: Summary;
    recentEvents: RecentEvent[];
    eventsByStatus: { status: string; total: number }[];
    permissions: Permissions;
}) {
    const metrics = [
        { label: 'Total events', value: summary.events },
        { label: 'Published events', value: summary.publishedEvents },
        { label: 'Draft events', value: summary.draftEvents },
        { label: 'Staff members', value: summary.members },
        { label: 'Departments', value: summary.departments },
        { label: 'Registrations', value: summary.registrations },
        { label: 'Check-ins', value: summary.checkedIn },
    ];

    return (
        <>
            <Head title="Organization analytics" />
            <OrganizationShell active="analytics" permissions={permissions}>
                <Heading
                    title="Organization analytics"
                    description="A current overview of events, registrations, staff, and check-ins."
                />

                <section
                    aria-label="Organization metrics"
                    className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                    {metrics.map((metric) => (
                        <article
                            key={metric.label}
                            className="rounded-xl border p-5"
                        >
                            <p className="text-sm text-muted-foreground">
                                {metric.label}
                            </p>
                            <p className="mt-2 text-3xl font-semibold tracking-tight">
                                {metric.value}
                            </p>
                        </article>
                    ))}
                </section>

                <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
                    <section className="rounded-xl border">
                        <div className="border-b p-5">
                            <h2 className="font-semibold">Recent events</h2>
                        </div>
                        {recentEvents.length === 0 ? (
                            <p className="p-5 text-sm text-muted-foreground">
                                No events to report yet.
                            </p>
                        ) : (
                            <ul className="divide-y">
                                {recentEvents.map((event) => (
                                    <li
                                        key={event.id}
                                        className="flex flex-wrap items-center justify-between gap-3 p-5"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {event.title}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {new Date(
                                                    event.starts_at,
                                                ).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-medium capitalize">
                                                {event.status}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {event.registrations_count}{' '}
                                                registrations
                                            </p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className="rounded-xl border p-5">
                        <h2 className="font-semibold">Events by status</h2>
                        {eventsByStatus.length === 0 ? (
                            <p className="mt-4 text-sm text-muted-foreground">
                                Status totals will appear when events are
                                created.
                            </p>
                        ) : (
                            <ul className="mt-4 space-y-3">
                                {eventsByStatus.map((row) => (
                                    <li
                                        key={row.status}
                                        className="flex items-center justify-between gap-3 text-sm"
                                    >
                                        <span className="capitalize">
                                            {row.status}
                                        </span>
                                        <span className="font-semibold">
                                            {row.total}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </OrganizationShell>
        </>
    );
}
