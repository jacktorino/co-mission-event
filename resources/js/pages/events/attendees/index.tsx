import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import {
    exportMethod as exportAttendees,
    index as attendeesIndex,
    importMethod as importAttendees,
    show as showAttendee,
} from '@/actions/App/Http/Controllers/EventAttendeeController';
import { index as registrationsIndex } from '@/actions/App/Http/Controllers/EventRegistrationController';
import { index as certificatesIndex } from '@/actions/App/Http/Controllers/EventCertificateController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type AttendeeStatus =
    | 'pending'
    | 'confirmed'
    | 'waitlisted'
    | 'cancelled'
    | 'rejected';

type AttendeeRecord = {
    id: number;
    name: string;
    email: string;
    status: AttendeeStatus;
    registered_at: string | null;
    checked_in_at: string | null;
};

type PaginatedAttendees = {
    data: AttendeeRecord[];
    links: Array<{
        url: string | null;
        label: string;
        active: boolean;
    }>;
};

type Filters = {
    search: string;
    status: 'all' | AttendeeStatus;
    attendance: 'all' | 'attended' | 'not_attended';
};

const statusSegments: Array<{ value: Filters['status']; label: string }> = [
    { value: 'all', label: 'Everyone' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'pending', label: 'Pending' },
    { value: 'waitlisted', label: 'Waitlist' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'rejected', label: 'Rejected' },
];

const attendanceSegments: Array<{
    value: Filters['attendance'];
    label: string;
}> = [
    { value: 'all', label: 'All attendance' },
    { value: 'attended', label: 'Attended' },
    { value: 'not_attended', label: 'Not checked in' },
];

function formatDate(value: string | null): string {
    if (value === null) {
        return '—';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

export default function EventAttendees({
    event,
    checkInUrl,
    attendees,
    statusCounts,
    attendanceCounts,
    filters,
}: {
    event: { id: number; title: string };
    checkInUrl: string;
    attendees: PaginatedAttendees;
    statusCounts: Record<string, number>;
    attendanceCounts: { attended: number; not_attended: number };
    filters: Filters;
}) {
    const [search, setSearch] = useState(filters.search);
    const importForm = useForm<{ file: File | null }>({ file: null });
    const totalCount = Object.values(statusCounts).reduce(
        (total, count) => total + count,
        0,
    );

    function searchAttendees(submission: FormEvent<HTMLFormElement>) {
        submission.preventDefault();
        router.get(
            attendeesIndex.url(event.id),
            {
                search: search.trim() || undefined,
                status: filters.status === 'all' ? undefined : filters.status,
                attendance:
                    filters.attendance === 'all'
                        ? undefined
                        : filters.attendance,
            },
            { preserveState: true, replace: true },
        );
    }

    function importCsv(submission: FormEvent<HTMLFormElement>) {
        submission.preventDefault();
        importForm.post(importAttendees.url(event.id), {
            forceFormData: true,
            onSuccess: () => importForm.reset(),
        });
    }

    return (
        <>
            <Head title={`Attendees - ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-2">
                        <Link
                            href="/my-events"
                            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                        >
                            <ArrowLeft className="size-4" />
                            Back to Event Management
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                Attendees
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {event.title} · {totalCount} participants
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline">
                            <Link href={certificatesIndex.url(event.id)}>
                                Certificates
                            </Link>
                        </Button>
                        <Button asChild variant="outline">
                            <Link href={checkInUrl}>QR check-in</Link>
                        </Button>
                        <Button asChild variant="outline">
                            <Link href={registrationsIndex.url(event.id)}>
                                Registration management
                            </Link>
                        </Button>
                        <Button asChild>
                            <a
                                href={exportAttendees.url(event.id, {
                                    query: {
                                        search: filters.search || undefined,
                                        status:
                                            filters.status === 'all'
                                                ? undefined
                                                : filters.status,
                                        attendance:
                                            filters.attendance === 'all'
                                                ? undefined
                                                : filters.attendance,
                                    },
                                })}
                            >
                                Export CSV
                            </a>
                        </Button>
                    </div>
                </header>

                <details className="rounded-xl border p-4">
                    <summary className="cursor-pointer font-semibold">
                        Import attendees from CSV
                    </summary>
                    <form
                        onSubmit={importCsv}
                        className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
                    >
                        <div className="grid gap-2">
                            <Input
                                type="file"
                                accept=".csv,text/csv"
                                onChange={(submission) =>
                                    importForm.setData(
                                        'file',
                                        submission.target.files?.[0] ?? null,
                                    )
                                }
                                aria-label="CSV file"
                            />
                            <p className="text-xs text-muted-foreground">
                                Include <code>name</code> and <code>email</code>{' '}
                                columns. Up to 1,000 rows and 5 MB. Imported
                                attendees are confirmed until capacity; overflow
                                is waitlisted. Import does not send emails.
                            </p>
                            {importForm.errors.file && (
                                <p className="text-sm text-destructive">
                                    {importForm.errors.file}
                                </p>
                            )}
                        </div>
                        <Button
                            type="submit"
                            disabled={
                                importForm.processing ||
                                importForm.data.file === null
                            }
                        >
                            {importForm.processing
                                ? 'Importing…'
                                : 'Import CSV'}
                        </Button>
                    </form>
                </details>

                <form
                    onSubmit={searchAttendees}
                    className="flex flex-wrap gap-2"
                >
                    <Input
                        value={search}
                        onChange={(submission) =>
                            setSearch(submission.target.value)
                        }
                        placeholder="Search name or email"
                        aria-label="Search attendees"
                        className="min-w-56 flex-1"
                    />
                    <Button type="submit" variant="outline">
                        Search
                    </Button>
                </form>

                <nav
                    aria-label="Attendee status segments"
                    className="flex flex-wrap gap-2"
                >
                    {statusSegments.map((segment) => {
                        const count =
                            segment.value === 'all'
                                ? totalCount
                                : (statusCounts[segment.value] ?? 0);

                        return (
                            <Button
                                key={segment.value}
                                asChild
                                size="sm"
                                variant={
                                    filters.status === segment.value
                                        ? 'default'
                                        : 'outline'
                                }
                            >
                                <Link
                                    href={attendeesIndex.url(event.id, {
                                        query: {
                                            search: filters.search || undefined,
                                            status:
                                                segment.value === 'all'
                                                    ? undefined
                                                    : segment.value,
                                            attendance:
                                                filters.attendance === 'all'
                                                    ? undefined
                                                    : filters.attendance,
                                        },
                                    })}
                                >
                                    {segment.label} ({count})
                                </Link>
                            </Button>
                        );
                    })}
                </nav>

                <nav
                    aria-label="Attendance segments"
                    className="flex flex-wrap gap-2"
                >
                    {attendanceSegments.map((segment) => {
                        const count =
                            segment.value === 'all'
                                ? totalCount
                                : attendanceCounts[segment.value];

                        return (
                            <Button
                                key={segment.value}
                                asChild
                                size="sm"
                                variant={
                                    filters.attendance === segment.value
                                        ? 'default'
                                        : 'outline'
                                }
                            >
                                <Link
                                    href={attendeesIndex.url(event.id, {
                                        query: {
                                            search: filters.search || undefined,
                                            status:
                                                filters.status === 'all'
                                                    ? undefined
                                                    : filters.status,
                                            attendance:
                                                segment.value === 'all'
                                                    ? undefined
                                                    : segment.value,
                                        },
                                    })}
                                >
                                    {segment.label} ({count})
                                </Link>
                            </Button>
                        );
                    })}
                </nav>

                {attendees.data.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-10 text-center">
                        <p className="font-medium">No attendees found</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Change the filters or import a CSV attendee list.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full min-w-[42rem] text-left text-sm">
                            <thead className="bg-muted/50 text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">
                                        Attendee
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Registration
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Attendance
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Registered
                                    </th>
                                    <th className="px-4 py-3">
                                        <span className="sr-only">Profile</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {attendees.data.map((attendee) => (
                                    <tr key={attendee.id}>
                                        <td className="px-4 py-3">
                                            <p className="font-medium">
                                                {attendee.name}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {attendee.email}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 capitalize">
                                            {attendee.status}
                                        </td>
                                        <td className="px-4 py-3">
                                            {attendee.checked_in_at
                                                ? 'Attended'
                                                : 'Not checked in'}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {formatDate(attendee.registered_at)}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                            >
                                                <Link
                                                    href={showAttendee.url({
                                                        event: event.id,
                                                        registration:
                                                            attendee.id,
                                                    })}
                                                >
                                                    View profile
                                                </Link>
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {attendees.links.length > 3 && (
                    <nav
                        aria-label="Attendee pages"
                        className="flex flex-wrap justify-center gap-2 pt-4"
                    >
                        {attendees.links.map((link, index) => (
                            <Button
                                key={`${link.label}-${index}`}
                                asChild
                                size="sm"
                                variant={link.active ? 'default' : 'outline'}
                                disabled={!link.url}
                            >
                                <Link href={link.url ?? '#'}>
                                    {link.label
                                        .replace(/<[^>]*>/g, '')
                                        .replace('&laquo;', '«')
                                        .replace('&raquo;', '»')}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                )}
            </main>
        </>
    );
}
