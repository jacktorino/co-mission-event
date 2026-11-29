import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
    DayPicker,
    type DropdownProps,
    type MonthCaptionProps,
    useDayPicker,
} from 'react-day-picker';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

function CalendarMonthsDropdown({
    'aria-label': ariaLabel,
    disabled,
    options,
    value,
}: DropdownProps) {
    const { goToMonth, months } = useDayPicker();
    const currentMonth = months[0]?.date;

    return (
        <Select
            value={value === undefined ? '' : String(value)}
            disabled={disabled}
            onValueChange={(month) => {
                if (!currentMonth) {
                    return;
                }

                const nextMonth = new Date(currentMonth);
                nextMonth.setMonth(Number(month));
                goToMonth(nextMonth);
            }}
        >
            <SelectTrigger
                size="sm"
                aria-label={ariaLabel}
                className="h-8 w-[112px] border-transparent bg-transparent px-2 shadow-none"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {options?.map((option) => (
                    <SelectItem
                        key={option.value}
                        value={String(option.value)}
                        disabled={option.disabled}
                    >
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function CalendarYearsDropdown({
    'aria-label': ariaLabel,
    disabled,
    options,
    value,
}: DropdownProps) {
    const { goToMonth, months } = useDayPicker();
    const currentMonth = months[0]?.date;

    return (
        <Select
            value={value === undefined ? '' : String(value)}
            disabled={disabled}
            onValueChange={(year) => {
                if (!currentMonth) {
                    return;
                }

                const nextMonth = new Date(currentMonth);
                nextMonth.setFullYear(Number(year));
                goToMonth(nextMonth);
            }}
        >
            <SelectTrigger
                size="sm"
                aria-label={ariaLabel}
                className="h-8 w-[88px] border-transparent bg-transparent px-2 shadow-none"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {options?.map((option) => (
                    <SelectItem
                        key={option.value}
                        value={String(option.value)}
                        disabled={option.disabled}
                    >
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function CalendarMonthCaption({
    children,
    className,
}: MonthCaptionProps) {
    const { goToMonth, nextMonth, previousMonth } = useDayPicker();

    return (
        <div className={cn('grid gap-2', className)}>
            <div className="flex items-center justify-center">{children}</div>
            <div className="flex items-center justify-between px-1">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label="Previous month"
                    disabled={!previousMonth}
                    onClick={() => {
                        if (previousMonth) {
                            goToMonth(previousMonth);
                        }
                    }}
                >
                    <ChevronLeft aria-hidden="true" className="size-5" />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label="Next month"
                    disabled={!nextMonth}
                    onClick={() => {
                        if (nextMonth) {
                            goToMonth(nextMonth);
                        }
                    }}
                >
                    <ChevronRight aria-hidden="true" className="size-5" />
                </Button>
            </div>
        </div>
    );
}

function Calendar({
    className,
    classNames,
    components,
    captionLayout = 'dropdown',
    showOutsideDays = true,
    ...props
}: ComponentProps<typeof DayPicker>) {
    return (
        <DayPicker
            components={{
                ...components,
                MonthCaption: CalendarMonthCaption,
                MonthsDropdown: CalendarMonthsDropdown,
                YearsDropdown: CalendarYearsDropdown,
            }}
            captionLayout={captionLayout}
            showOutsideDays={showOutsideDays}
            className={cn('p-3', className)}
            classNames={{
                months: 'flex flex-col gap-4',
                month: 'space-y-4',
                month_caption:
                    'grid gap-2 pt-1',
                caption_label: 'text-sm font-medium',
                dropdowns: 'flex items-center justify-center gap-1',
                nav: 'hidden',
                month_grid: 'w-full border-collapse',
                weekdays: 'flex',
                weekday:
                    'w-9 rounded-md text-center text-[0.8rem] font-normal text-muted-foreground',
                week: 'mt-2 flex w-full',
                day: 'relative size-9 p-0 text-center text-sm',
                day_button:
                    'inline-flex size-9 items-center justify-center rounded-md p-0 font-normal hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40',
                selected:
                    'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground',
                today: 'bg-accent text-accent-foreground',
                outside: 'text-muted-foreground opacity-50',
                disabled: 'text-muted-foreground opacity-40',
                hidden: 'invisible',
                ...classNames,
            }}
            {...props}
        />
    );
}

export { Calendar };
