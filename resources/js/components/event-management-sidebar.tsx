import { Link, usePage } from '@inertiajs/react';
import {
    Award,
    BellRing,
    Blocks,
    CalendarDays,
    CreditCard,
    LayoutDashboard,
    Paintbrush,
    Ticket,
    ListChecks,
    UsersRound,
    ClipboardList,
    ScanLine,
} from 'lucide-react';
import EventCommunicationController from '@/actions/App/Http/Controllers/EventCommunicationController';
import { index as attendeesIndex } from '@/actions/App/Http/Controllers/EventAttendeeController';
import { index as registrationsIndex } from '@/actions/App/Http/Controllers/EventRegistrationController';
import { index as eventModulesIndex } from '@/actions/App/Http/Controllers/EventModuleController';
import EventPlanController from '@/actions/App/Http/Controllers/EventPlanController';
import { edit as editSchedule } from '@/actions/App/Http/Controllers/EventScheduleController';
import { edit as editProgramDesigner } from '@/actions/App/Http/Controllers/EventProgramDesignerController';
import { index as ticketsIndex } from '@/actions/App/Http/Controllers/TicketingController';
import { index as paymentsIndex } from '@/routes/events/payments';
import { index as checkinIndex } from '@/routes/events/attendees/check-in';
import { index as certificatesIndex } from '@/actions/App/Http/Controllers/EventCertificateController';
import { manage as manageEvent } from '@/routes/events';
import { Button } from '@/components/ui/button';

export type EventManagementNavigation = {
    id: number;
    title: string;
    status: 'draft' | 'published' | 'archived';
    can_edit: boolean;
    can_manage_registrations: boolean;
    can_manage_attendees: boolean;
    can_manage_schedule: boolean;
    can_manage_tickets: boolean;
    can_check_in: boolean;
    pending_payments?: number;
    pending_registrations?: number;
};

export default function EventManagementSidebar({
    event,
}: {
    event: EventManagementNavigation;
}) {
    const { url } = usePage();
    const currentPath = url.split('?')[0];
    const pendingPayments = event.pending_payments ?? 0;
    const pendingRegistrations = event.pending_registrations ?? 0;

    function isActive(href: string): boolean {
        const overviewPath = manageEvent.url(event.id);
        const checkinPath = checkinIndex.url(event.id);
        const ticketsPath = ticketsIndex.url(event.id);
        const paymentsPath = paymentsIndex.url(event.id);

        if (href === overviewPath) {
            return currentPath === overviewPath;
        }

        if (
            href === attendeesIndex.url(event.id) &&
            (currentPath === checkinPath ||
                currentPath.startsWith(`${checkinPath}/`))
        ) {
            return false;
        }

        if (
            href === ticketsPath &&
            (currentPath === paymentsPath ||
                currentPath.startsWith(`${paymentsPath}/`))
        ) {
            return false;
        }

        return currentPath === href || currentPath.startsWith(`${href}/`);
    }

    const dashboardItem = {
        title: 'Dashboard',
        href: manageEvent.url(event.id),
        icon: <LayoutDashboard className="size-4" />,
        visible: event.can_edit,
    };
    const planningItems = [
        {
            title: 'Schedule Builder',
            href: editSchedule.url(event.id),
            icon: <CalendarDays className="size-4" />,
            visible: event.can_manage_schedule,
        },
        {
            title: 'Program designer',
            href: editProgramDesigner.url(event.id),
            icon: <Paintbrush className="size-4" />,
            visible: event.can_edit,
        },
        {
            title: 'Event Plan',
            href: EventPlanController.index.url(event.id),
            icon: <ListChecks className="size-4" />,
            visible: event.can_edit,
        },
    ];
    const eventToolItems = [
        {
            title: 'Announcements',
            href: EventCommunicationController.index.url(event.id),
            icon: <BellRing className="size-4" />,
            visible: event.can_edit,
        },
        {
            title: 'Special modules',
            href: eventModulesIndex.url(event.id),
            icon: <Blocks className="size-4" />,
            visible: event.can_edit,
        },
    ];
    const attendeeItems = [
        {
            title: 'Create a Ticket',
            href: ticketsIndex.url(event.id),
            icon: <Ticket className="size-4" />,
            visible: event.can_manage_tickets,
        },
        {
            title: 'Verify Payments',
            href: paymentsIndex.url(event.id),
            icon: <CreditCard className="size-4" />,
            visible: event.can_manage_tickets,
            count: pendingPayments,
        },
        {
            title: 'Registrations',
            href: registrationsIndex.url(event.id),
            icon: <ClipboardList className="size-4" />,
            visible: event.can_manage_registrations,
            count: pendingRegistrations,
        },
        {
            title: 'Attendees',
            href: attendeesIndex.url(event.id),
            icon: <UsersRound className="size-4" />,
            visible: event.can_manage_attendees,
        },
        {
            title: 'Check-in',
            href: checkinIndex.url(event.id),
            icon: <ScanLine className="size-4" />,
            visible: event.can_check_in,
        },
        {
            title: 'Certificates',
            href: certificatesIndex.url(event.id),
            icon: <Award className="size-4" />,
            visible: event.can_edit,
        },
    ];

    function renderMenuLink(item: {
        title: string;
        href: string;
        icon: React.ReactNode;
        visible?: boolean;
        count?: number;
    }) {
        const active = isActive(item.href);

        return (
            <Button
                key={item.title}
                asChild
                size="sm"
                variant="outline"
                className={`h-10 w-10 shrink-0 justify-center p-0 lg:h-8 lg:w-full lg:justify-start lg:px-3 ${active ? 'border-primary/50 bg-primary/10 text-primary' : ''}`}
            >
                <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    aria-label={item.title}
                    title={item.title}
                >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="hidden lg:inline">{item.title}</span>
                    {item.count !== undefined && item.count > 0 && (
                        <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white">
                            {item.count > 99 ? '99+' : item.count}
                        </span>
                    )}
                </Link>
            </Button>
        );
    }

    return (
        <aside className="w-full shrink-0 border-b bg-background px-4 py-2 lg:h-full lg:w-64 lg:overflow-hidden lg:rounded-bl-2xl lg:border-r lg:border-b-0 lg:py-8">
            <div className="mb-5 hidden border-b pb-4 lg:block">
                <p className="mt-1 truncate font-medium" title={event.title}>
                    {event.title}
                </p>
            </div>
            <nav
                aria-label={`${event.title} management menus`}
                className="flex gap-2 overflow-x-auto overscroll-x-contain pb-1 lg:block lg:space-y-5 lg:overflow-visible lg:pb-0"
            >
                {dashboardItem.visible && (
                    <section className="contents lg:block">
                        <h2 className="mb-2 hidden px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:block">
                            Dashboard
                        </h2>
                        <div className="flex flex-row gap-2 lg:flex-col">
                            {renderMenuLink(dashboardItem)}
                        </div>
                    </section>
                )}
                {planningItems.some((item) => item.visible) && (
                    <section className="contents lg:block">
                        <h2 className="mb-2 hidden px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:block">
                            Plan &amp; design
                        </h2>
                        <div className="flex flex-row gap-2 lg:flex-col">
                            {planningItems
                                .filter((item) => item.visible)
                                .map(renderMenuLink)}
                        </div>
                    </section>
                )}
                {eventToolItems.some((item) => item.visible) && (
                    <section className="contents lg:block">
                        <h2 className="mb-2 hidden px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:block">
                            Event setup
                        </h2>
                        <div className="flex flex-row gap-2 lg:flex-col">
                            {eventToolItems
                                .filter((item) => item.visible)
                                .map(renderMenuLink)}
                        </div>
                    </section>
                )}
                {attendeeItems.some((item) => item.visible) && (
                    <section className="contents lg:block">
                        <h2 className="mb-2 hidden px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:block">
                            Registration &amp; attendance
                        </h2>
                        <div className="flex flex-row gap-2 lg:flex-col">
                            {attendeeItems
                                .filter((item) => item.visible)
                                .map(renderMenuLink)}
                        </div>
                    </section>
                )}
            </nav>
        </aside>
    );
}
