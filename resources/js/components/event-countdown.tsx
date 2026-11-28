import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

type EventCountdownProps = {
    startsAt: string;
    endsAt?: string | null;
    className?: string;
};

function pad(value: number): string {
    return value.toString().padStart(2, '0');
}

export function EventCountdown({
    startsAt,
    endsAt,
    className,
}: EventCountdownProps) {
    const [now, setNow] = useState(() => Date.now());
    const startsAtTime = new Date(startsAt).getTime();
    const endsAtTime = endsAt ? new Date(endsAt).getTime() : null;

    useEffect(() => {
        const timer = window.setInterval(() => {
            const currentTime = Date.now();
            setNow(currentTime);

            if (
                (endsAtTime !== null && currentTime >= endsAtTime) ||
                (endsAtTime === null && currentTime >= startsAtTime)
            ) {
                window.clearInterval(timer);
            }
        }, 1000);

        return () => window.clearInterval(timer);
    }, [endsAtTime, startsAtTime]);

    let message: string;

    if (!Number.isFinite(startsAtTime)) {
        message = 'Countdown unavailable';
    } else if (endsAtTime !== null && now >= endsAtTime) {
        message = 'Event ended';
    } else if (now >= startsAtTime) {
        message = endsAtTime === null ? 'Event has started' : 'Happening now';
    } else {
        const totalSeconds = Math.floor((startsAtTime - now) / 1000);
        const days = Math.floor(totalSeconds / 86_400);
        const hours = Math.floor((totalSeconds % 86_400) / 3_600);
        const minutes = Math.floor((totalSeconds % 3_600) / 60);
        const seconds = totalSeconds % 60;
        const timeLeft =
            days > 0
                ? `${days}d ${hours}h ${pad(minutes)}m ${pad(seconds)}s`
                : `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;

        message = `Starts in ${timeLeft}`;
    }

    return (
        <p
            role="timer"
            aria-label={message}
            className={cn(
                'text-sm font-semibold text-green-800 dark:text-green-300',
                className,
            )}
        >
            {message}
        </p>
    );
}
