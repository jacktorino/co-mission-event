import { CalendarDays } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { formatTime12Hour } from '@/lib/date-time';
import { cn } from '@/lib/utils';

export type AvailabilityBooking = {
    venue_id: number | null;
    venue_name: string | null;
    starts_at: string;
    ends_at: string;
    timezone?: string;
};

type FieldRole = 'start' | 'end' | 'instant';

type DateTimePickerProps = {
    id: string;
    value: string;
    onChange: (value: string) => void;
    timezone: string;
    bookings?: AvailabilityBooking[];
    venueIds?: Array<number | null>;
    venueNames?: Array<string | null>;
    role?: FieldRole;
    counterpartValue?: string;
    required?: boolean;
    clearable?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    className?: string;
};

type LocalBooking = {
    venue_id: number | null;
    venue_name: string | null;
    starts_at: string;
    ends_at: string;
};

function dateFromValue(value: string): Date | undefined {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);

    return match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : undefined;
}

function dateTimeInTimezone(value: string, timezone: string): string {
    if (!value.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(value)) {
        return value.slice(0, 16);
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date);
    const part = (type: string) =>
        parts.find((valuePart) => valuePart.type === type)?.value ?? '';

    return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

function isValidTimezone(timezone: string): boolean {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(0);

        return true;
    } catch (error) {
        if (error instanceof RangeError) {
            return false;
        }

        throw error;
    }
}

function addLocalMinutes(value: string, minutes: number): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);

    if (!match) {
        return value;
    }

    const date = new Date(
        Date.UTC(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
            Number(match[4]),
            Number(match[5]),
        ),
    );
    date.setUTCMinutes(date.getUTCMinutes() + minutes);

    return date.toISOString().slice(0, 16);
}

function dateFromCalendar(date: Date): string {
    return [
        date.getFullYear().toString().padStart(4, '0'),
        (date.getMonth() + 1).toString().padStart(2, '0'),
        date.getDate().toString().padStart(2, '0'),
    ].join('-');
}

function nextDate(value: string): string {
    const date = dateFromValue(value);

    if (!date) {
        return value;
    }

    date.setDate(date.getDate() + 1);

    return dateFromCalendar(date);
}

function displayValue(value: string): string {
    const [date, time] = value.split('T');

    if (!date || !time) {
        return value;
    }

    const [year, month, day] = date.split('-').map(Number);
    const dateLabel = new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, day, 12)));

    return `${dateLabel} · ${formatTime12Hour(time)}`;
}

function bookingMatchesVenue(
    booking: AvailabilityBooking,
    venueIds: Array<number | null>,
    venueNames: Array<string | null>,
): boolean {
    if (
        booking.venue_id !== null &&
        venueIds.some(
            (venueId) => venueId !== null && venueId === booking.venue_id,
        )
    ) {
        return true;
    }

    const names = venueNames
        .filter((name): name is string => !!name?.trim())
        .map((name) => name.trim().toLocaleLowerCase());

    return (
        booking.venue_name !== null &&
        names.includes(booking.venue_name.trim().toLocaleLowerCase())
    );
}

function intervalOverlaps(
    start: string,
    end: string,
    bookings: LocalBooking[],
): boolean {
    return bookings.some(
        (booking) => start < booking.ends_at && end > booking.starts_at,
    );
}

function isDayFullyBooked(day: string, bookings: LocalBooking[]): boolean {
    const startOfDay = `${day}T00:00`;
    const endOfDay = `${nextDate(day)}T00:00`;
    const intervals = bookings
        .filter(
            (booking) =>
                booking.starts_at < endOfDay && booking.ends_at > startOfDay,
        )
        .sort((first, second) =>
            first.starts_at.localeCompare(second.starts_at),
        );
    let cursor = startOfDay;

    for (const interval of intervals) {
        if (interval.ends_at <= cursor) {
            continue;
        }

        if (interval.starts_at > cursor) {
            return false;
        }

        cursor = interval.ends_at;

        if (cursor >= endOfDay) {
            return true;
        }
    }

    return false;
}

export function DateTimePicker({
    id,
    value,
    onChange,
    timezone,
    bookings = [],
    venueIds = [],
    venueNames = [],
    role = 'instant',
    counterpartValue = '',
    required = false,
    clearable = false,
    placeholder = 'Select date and time',
    ariaLabel,
    className,
}: DateTimePickerProps) {
    const [open, setOpen] = useState(false);
    const [conflictMessage, setConflictMessage] = useState('');
    const hasValidTimezone = useMemo(
        () => isValidTimezone(timezone),
        [timezone],
    );
    const localBookings = useMemo(
        () =>
            (hasValidTimezone ? bookings : [])
                .filter((booking) =>
                    bookingMatchesVenue(booking, venueIds, venueNames),
                )
                .map((booking) => ({
                    venue_id: booking.venue_id,
                    venue_name: booking.venue_name,
                    starts_at: dateTimeInTimezone(booking.starts_at, timezone),
                    ends_at: dateTimeInTimezone(booking.ends_at, timezone),
                }))
                .filter(
                    (booking) =>
                        booking.starts_at !== '' && booking.ends_at !== '',
                ),
        [bookings, hasValidTimezone, timezone, venueIds, venueNames],
    );
    const groups = useMemo(() => {
        const venueGroups = venueIds
            .filter((venueId): venueId is number => venueId !== null)
            .map((venueId) =>
                localBookings.filter((booking) => booking.venue_id === venueId),
            );

        for (const venueName of venueNames) {
            if (!venueName?.trim()) {
                continue;
            }

            const normalizedName = venueName.trim().toLocaleLowerCase();
            venueGroups.push(
                localBookings.filter((booking) => {
                    return (
                        booking.venue_name?.trim().toLocaleLowerCase() ===
                        normalizedName
                    );
                }),
            );
        }

        return venueGroups.length > 0 ? venueGroups : [localBookings];
    }, [bookings, localBookings, venueIds, venueNames]);
    const selectedDate = value.split('T')[0] ?? '';
    const selectedTime = value.split('T')[1] ?? '';
    const month = dateFromValue(value);
    const currentYear = new Date().getFullYear();
    const selectedYear = month?.getFullYear() ?? currentYear;
    const startMonth = new Date(
        Math.min(currentYear, selectedYear) - 100,
        0,
        1,
    );
    const endMonth = new Date(Math.max(currentYear, selectedYear) + 100, 11, 1);
    const [displayMonth, setDisplayMonth] = useState(month ?? new Date());
    const dayBookings = localBookings.filter(
        (booking) =>
            booking.starts_at < `${nextDate(selectedDate)}T00:00` &&
            booking.ends_at > `${selectedDate}T00:00`,
    );

    useEffect(() => {
        const selectedMonth = dateFromValue(value);

        if (selectedMonth) {
            setDisplayMonth(selectedMonth);
        }
    }, [value]);

    function isCandidateAvailable(candidate: string): boolean {
        if (role === 'instant') {
            return !localBookings.some(
                (booking) =>
                    candidate >= booking.starts_at &&
                    candidate < booking.ends_at,
            );
        }

        const start = role === 'start' ? candidate : counterpartValue;
        const end =
            role === 'end'
                ? candidate
                : role === 'start' && counterpartValue === ''
                  ? addLocalMinutes(candidate, 60)
                  : counterpartValue;

        return !(
            start !== '' &&
            end !== '' &&
            end > start &&
            intervalOverlaps(start, end, localBookings)
        );
    }

    function selectValue(candidate: string): void {
        if (!isCandidateAvailable(candidate)) {
            setConflictMessage(
                'That time overlaps another booking at this venue. Choose a different time.',
            );

            return;
        }

        setConflictMessage('');
        onChange(candidate);
    }

    function selectDate(date: Date | undefined): void {
        if (!date) {
            return;
        }

        const day = dateFromCalendar(date);
        let candidate = `${day}T${selectedTime || '09:00'}`;

        if (!isCandidateAvailable(candidate)) {
            const firstAvailableMinute = Array.from(
                { length: 1440 },
                (_, minute) =>
                    `${day}T${Math.floor(minute / 60)
                        .toString()
                        .padStart(
                            2,
                            '0',
                        )}:${(minute % 60).toString().padStart(2, '0')}`,
            ).find(isCandidateAvailable);

            if (!firstAvailableMinute) {
                setConflictMessage(
                    'There are no available times at this venue on this date.',
                );

                return;
            }

            candidate = firstAvailableMinute;
        }

        setConflictMessage('');
        onChange(candidate);
    }

    function dateIsDisabled(date: Date): boolean {
        const day = dateFromCalendar(date);

        return groups.some((group) => isDayFullyBooked(day, group));
    }

    return (
        <div className={cn('grid gap-2', className)}>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        aria-label={ariaLabel}
                        aria-required={required}
                        aria-invalid={conflictMessage !== ''}
                        aria-haspopup="dialog"
                        className={cn(
                            'w-full justify-start text-left font-normal',
                            value === '' && 'text-muted-foreground',
                        )}
                    >
                        <CalendarDays className="size-4" />
                        {value ? displayValue(value) : placeholder}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                        mode="single"
                        selected={dateFromValue(value)}
                        onSelect={selectDate}
                        month={displayMonth}
                        onMonthChange={setDisplayMonth}
                        startMonth={startMonth}
                        endMonth={endMonth}
                        disabled={dateIsDisabled}
                    />
                    <div className="grid gap-2 border-t p-3">
                        <label
                            htmlFor={`${id}-time`}
                            className="text-sm font-medium"
                        >
                            Time ({timezone})
                        </label>
                        <Input
                            id={`${id}-time`}
                            type="time"
                            lang="en-US"
                            value={selectedTime}
                            disabled={selectedDate === ''}
                            onChange={(change) => {
                                if (
                                    selectedDate !== '' &&
                                    change.target.value !== ''
                                ) {
                                    selectValue(
                                        `${selectedDate}T${change.target.value}`,
                                    );
                                }
                            }}
                        />
                        {dayBookings.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                                Some times on this date are already booked.
                            </p>
                        )}
                        {!hasValidTimezone && (
                            <p
                                role="alert"
                                className="text-xs text-destructive"
                            >
                                Enter a valid time zone to check venue
                                availability.
                            </p>
                        )}
                        {conflictMessage !== '' && (
                            <p
                                role="alert"
                                className="text-xs text-destructive"
                            >
                                {conflictMessage}
                            </p>
                        )}
                        {clearable && value !== '' && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="justify-start px-0"
                                onClick={() => {
                                    setConflictMessage('');
                                    onChange('');
                                }}
                            >
                                Clear date and time
                            </Button>
                        )}
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    );
}
