import { usePage, usePoll } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

type NotificationCounts = {
    pending_payments: number;
    pending_registrations: number;
};

type GlobalNotificationPageProps = {
    notificationCounts?: NotificationCounts;
};

export function GlobalNotificationPoller() {
    const { notificationCounts } = usePage<GlobalNotificationPageProps>().props;
    const counts = notificationCounts ?? {
        pending_payments: 0,
        pending_registrations: 0,
    };
    const previousCounts = useRef(counts);

    usePoll(5000, {
        only: ['notificationCounts', 'eventNavigation', 'event'],
    });

    useEffect(() => {
        const previous = previousCounts.current;

        if (counts.pending_payments > previous.pending_payments) {
            const count = counts.pending_payments - previous.pending_payments;
            toast.info(
                `${count} new payment${count === 1 ? '' : 's'} need verification.`,
            );
        }

        if (counts.pending_registrations > previous.pending_registrations) {
            const count =
                counts.pending_registrations - previous.pending_registrations;
            toast.info(
                `${count} new registration${count === 1 ? '' : 's'} need review.`,
            );
        }

        previousCounts.current = counts;
    }, [counts]);

    return null;
}
