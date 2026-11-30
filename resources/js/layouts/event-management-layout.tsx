import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import EventManagementSidebar, {
    type EventManagementNavigation,
} from '@/components/event-management-sidebar';
import { myEvents } from '@/routes';
import { manage as manageEvent } from '@/routes/events';

type EventManagementPageProps = {
    eventNavigation: EventManagementNavigation;
    module?: { label: string };
};

const pageTitles: Record<string, string> = {
    'events/attendees/index': 'Attendees',
    'events/attendees/show': 'Attendee details',
    'events/check-in/index': 'Check-in',
    'events/certificates/index': 'Certificates',
    'events/modules/index': 'Special modules',
    'events/modules/show': 'Special modules',
    'events/notifications': 'Announcements',
    'events/plan': 'Event Plan',
    'events/registrations': 'Registrations',
    'events/schedule': 'Schedule',
    'events/tickets/create': 'Create a Ticket',
    'events/payments/index': 'Verify Payments',
};

export default function EventManagementLayout({
    children,
}: {
    children: ReactNode;
}) {
    const page = usePage<EventManagementPageProps>();
    const { eventNavigation } = page.props;
    const currentPageTitle =
        page.props.module?.label ??
        pageTitles[page.component] ??
        'Event management';

    return (
        <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
            <EventManagementSidebar event={eventNavigation} />
            <div className="min-h-0 min-w-0 flex-1 lg:flex lg:flex-col">
                <div className="border-b px-4 py-4 sm:px-6 lg:px-10">
                    <Breadcrumbs
                        breadcrumbs={[
                            { title: 'My Events', href: myEvents() },
                            {
                                title: eventNavigation.title,
                                href: manageEvent.url(eventNavigation.id),
                            },
                            { title: currentPageTitle, href: page.url },
                        ]}
                    />
                </div>
                <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
    );
}
