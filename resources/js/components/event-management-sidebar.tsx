import { Link, usePage } from '@inertiajs/react';
import {
    BellRing,
    Blocks,
    CalendarDays,
    CreditCard,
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
import { index as ticketsIndex } from '@/actions/App/Http/Controllers/TicketingController';
import { index as checkinIndex } from '@/routes/events/attendees/check-in';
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
};

export default function EventManagementSidebar({
    event,
}: {
    event: EventManagementNavigation;
}) {
    const { url } = usePage();
    const currentPath = url.split('?')[0];

    function isActive(href: string): boolean {
        const checkinPath = checkinIndex.url(event.id);

        if (
            href === attendeesIndex.url(event.id) &&
            (currentPath === checkinPath ||
                currentPath.startsWith(`${checkinPath}/`))
        ) {
            return false;
        }

        return currentPath === href || currentPath.startsWith(`${href}/`);
    }

    const eventToolItems = [
        {
            title: 'Event Plan',
            href: EventPlanController.index.url(event.id),
            icon: <ListChecks className="size-4" />,
        },
        {
            title: 'Announcements',
            href: EventCommunicationController.index.url(event.id),
            icon: <BellRing className="size-4" />,
        },
        {
            title: 'Special modules',
            href: eventModulesIndex.url(event.id),
            icon: <Blocks className="size-4" />,
        },
    ];
    const attendeeItems = [
        {
            title: 'Schedule',
            href: editSchedule.url(event.id),
            icon: <CalendarDays className="size-4" />,
            visible: event.can_manage_schedule,
        },
        {
            title: 'Tickets & payments',
            href: ticketsIndex.url(event.id),
            icon: <CreditCard className="size-4" />,
            visible: event.can_manage_tickets,
        },
        {
            title: 'Registrations',
            href: registrationsIndex.url(event.id),
            icon: <ClipboardList className="size-4" />,
            visible: event.can_manage_registrations,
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
    ];

    function renderMenuLink(item: {
        title: string;
        href: string;
        icon: React.ReactNode;
    }) {
        const active = isActive(item.href);

        return (
            <Button
                key={item.title}
                asChild
                size="sm"
                variant="outline"
                className={`w-full justify-start ${active ? 'border-primary/50 bg-primary/10 text-primary' : ''}`}
            >
                <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                >
                    {item.icon}
                    {item.title}
                </Link>
            </Button>
        );
    }

    return (
        <aside className="w-full shrink-0 border-b bg-background px-4 py-6 lg:h-full lg:w-64 lg:overflow-hidden lg:rounded-bl-2xl lg:border-r lg:border-b-0 lg:py-8">
            <div className="mb-5 border-b pb-4">
                <p className="mt-1 truncate font-medium" title={event.title}>
                    {event.title}
                </p>
            </div>
            <nav
                aria-label={`${event.title} management menus`}
                className="space-y-5"
            >
                {event.can_edit && (
                    <section>
                        <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Event tools
                        </h2>
                        <div className="flex flex-col gap-2">
                            {eventToolItems.map(renderMenuLink)}
                        </div>
                    </section>
                )}
                {attendeeItems.some((item) => item.visible) && (
                    <section>
                        <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Attendees &amp; payments
                        </h2>
                        <div className="flex flex-col gap-2">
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
