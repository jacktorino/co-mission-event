import EventTickets, {
    type TicketingSection,
} from '@/pages/events/tickets/index';

export default function CreateTicket(
    props: React.ComponentProps<typeof EventTickets> & {
        section?: TicketingSection;
    },
) {
    return <EventTickets {...props} section="tickets" />;
}
