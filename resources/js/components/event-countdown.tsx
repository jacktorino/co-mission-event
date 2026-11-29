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
            { value: pad(days), unit: 'Days' },
            { value: pad(hours), unit: 'Hours' },
            { value: pad(minutes), unit: 'Minutes' },
            { value: pad(seconds), unit: 'Seconds' },
        ];
        message = `Starts in ${days} days, ${hours} hours, ${minutes} minutes, and ${seconds} seconds`;
    }

    return (
        <div
            role="timer"
            aria-label={message}
            className={cn('flex items-center text-white', className)}
        >
            {timeUnits.length > 0 ? (
                <div
                    className={cn(
                        'flex items-start gap-2 sm:gap-3',
                        compact && 'gap-1 sm:gap-2',
                    )}
                >
                    {timeUnits.map(({ value, unit }, index) => (
                        <div
                            key={unit}
                            className={cn(
                                'flex items-start gap-2 sm:gap-3',
                                compact && 'gap-1 sm:gap-2',
                            )}
                        >
                            <span className="flex min-w-12 flex-col items-center gap-1 sm:min-w-16">
                                <span
                                    className={cn(
                                        'text-3xl leading-none font-light tracking-tight tabular-nums sm:text-4xl',
                                        compact && 'text-xl sm:text-2xl',
                                    )}
                                >
                                    {value}
                                </span>
                                <span
                                    className={cn(
                                        'text-[0.6rem] leading-none font-medium tracking-[0.16em] text-white/75 uppercase',
                                        compact &&
                                            'text-[0.45rem] sm:text-[0.55rem]',
                                    )}
                                >
                                    {unit}
                                </span>
                            </span>
                            {index < timeUnits.length - 1 && (
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'mt-0.5 text-2xl leading-none font-light text-white/80 sm:text-3xl',
                                        compact && 'mt-0 text-lg sm:text-xl',
                                    )}
                                >
                                    :
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                message
            )}
        </div>
    );
}
