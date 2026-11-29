import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

type EventCountdownProps = {
    startsAt: string;
    endsAt?: string | null;
    className?: string;
    compact?: boolean;
};

function pad(value: number): string {
    return value.toString().padStart(2, '0');
}

export function EventCountdown({
    startsAt,
    endsAt,
    className,
    compact = false,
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
    let timeUnits: { value: string; unit: string }[] = [];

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
        timeUnits = [
            ...(days > 0 ? [{ value: String(days), unit: 'd' }] : []),
            { value: pad(hours), unit: 'h' },
            { value: pad(minutes), unit: 'm' },
            { value: pad(seconds), unit: 's' },
        ];
        const timeLeft = timeUnits
            .map(({ value, unit }) => `${value}${unit}`)
            .join(' ');

        message = `Starts in ${timeLeft}`;
    }

    return (
        <div
            role="timer"
            aria-label={message}
            className={cn(
                'flex flex-wrap items-center gap-2 text-sm font-semibold text-white',
                compact && 'gap-1.5 text-xs sm:gap-2 sm:text-sm',
                className,
            )}
        >
            {timeUnits.length > 0 ? (
                <>
                    <span className={cn('mr-1', compact && 'mr-0.5 sm:mr-1')}>Starts in</span>
                    {timeUnits.map(({ value, unit }) => (
                        <span
                            key={unit}
                            className={cn(
                                'inline-flex min-w-16 items-baseline justify-center gap-1 rounded-lg border border-white/20 bg-emerald-950/75 px-3 py-2.5 text-2xl leading-none font-extrabold tabular-nums shadow-[0_3px_0_rgba(2,20,16,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md sm:min-w-20 sm:text-3xl',
                                compact && 'min-w-12 gap-0.5 px-2 py-2 text-xl sm:min-w-16 sm:gap-1 sm:px-3 sm:py-2.5 sm:text-2xl',
                            )}
                        >
                            {value}
                            <span className={cn('text-base font-semibold text-emerald-100/75 sm:text-lg', compact && 'text-sm sm:text-base')}>
                                {unit}
                            </span>
                        </span>
                    ))}
                </>
            ) : (
                message
            )}
        </div>
    );
}
