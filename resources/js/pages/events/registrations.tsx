import { Head, Link, router, usePoll } from '@inertiajs/react';
import {
    approve as approveRegistration,
    cancel as cancelRegistration,
    index as registrationsIndex,
    reject as rejectRegistration,
    resendTicket,
} from '@/actions/App/Http/Controllers/EventRegistrationController';
import { index as attendeesIndex } from '@/actions/App/Http/Controllers/EventAttendeeController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type RegistrationStatus = 'pending' | 'confirmed' | 'waitlisted' | 'cancelled' | 'rejected';
type RegistrationRecord = {
    id: number;
    name: string;
    email: string;
    status: RegistrationStatus;
    ticket_status: string;
    ticket_qr_url: string;
    ticket_email: {
        status: string;
        attempt_count: number;
        sent_at: string | null;
        last_attempt_at: string | null;
    } | null;
    registered_at: string | null;
    answers: Array<{ question: string; answer: string }>;
    history: Array<{ status: string; changed_at?: string | null; note?: string | null }>;
};
type PaginatedRegistrations = { data: RegistrationRecord[]; links: Array<{ url: string | null; label: string; active: boolean }> };
type Filter = 'all' | RegistrationStatus;

const filters: Array<{ value: Filter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'waitlisted', label: 'Waitlist' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'rejected', label: 'Rejected' },
];

function formatDate(value: string | null): string {
    if (value === null) return 'Unknown date';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', hour12: true }).format(new Date(value));
}

function postAction(url: string): void {
    router.post(url, {}, { preserveScroll: true });
}

function statusClass(status: RegistrationStatus): string {
    return {
        pending: 'border-amber-200 bg-amber-50 text-amber-700',
        confirmed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
        waitlisted: 'border-blue-200 bg-blue-50 text-blue-700',
        cancelled: 'border-slate-200 bg-slate-100 text-slate-700',
        rejected: 'border-rose-200 bg-rose-50 text-rose-700',
    }[status];
}

function RegistrationDetails({ registration }: { registration: RegistrationRecord }) {
    if (registration.answers.length === 0 && registration.history.length === 0) {
        return <span className="text-muted-foreground">No details</span>;
    }
    return (
        <details className="max-w-sm">
            <summary className="cursor-pointer font-medium">View details</summary>
            <div className="mt-3 grid gap-4 rounded-lg bg-muted/40 p-3">
                {registration.answers.length > 0 && <dl className="grid gap-2">{registration.answers.map((answer) => <div key={answer.question}><dt className="text-xs text-muted-foreground">{answer.question}</dt><dd>{answer.answer || '—'}</dd></div>)}</dl>}
                {registration.history.length > 0 && <ol className="grid gap-2">{registration.history.map((entry, index) => <li key={`${entry.changed_at ?? 'status'}-${index}`}><span className="font-medium capitalize">{entry.status}</span>{entry.note && <span className="text-muted-foreground"> · {entry.note}</span>}<p className="text-xs text-muted-foreground">{formatDate(entry.changed_at ?? null)}</p></li>)}</ol>}
            </div>
        </details>
    );
}

function RegistrationActions({ eventId, registration }: { eventId: number; registration: RegistrationRecord }) {
    return (
        <div className="flex flex-wrap justify-end gap-2">
            {registration.status === 'pending' && <>
                <Button size="sm" onClick={() => postAction(approveRegistration.url({ event: eventId, registration: registration.id }))}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => postAction(rejectRegistration.url({ event: eventId, registration: registration.id }))}>Reject</Button>
            </>}
            {registration.status === 'waitlisted' && <Button size="sm" variant="outline" onClick={() => postAction(rejectRegistration.url({ event: eventId, registration: registration.id }))}>Remove from waitlist</Button>}
            {['pending', 'confirmed', 'waitlisted'].includes(registration.status) && <Button size="sm" variant="ghost" onClick={() => postAction(cancelRegistration.url({ event: eventId, registration: registration.id }))}>Cancel</Button>}
            {registration.status === 'confirmed' && <>
                <Button asChild size="sm" variant="outline"><a href={registration.ticket_qr_url} target="_blank" rel="noreferrer">Preview QR</a></Button>
                <Button size="sm" variant="outline" onClick={() => postAction(resendTicket.url({ event: eventId, registration: registration.id }))}>Resend ticket</Button>
            </>}
        </div>
    );
}

export default function EventRegistrations({ event, registrations, statusCounts, activeStatus }: {
    event: { id: number; title: string; capacity: number | null; registration_requires_approval: boolean };
    registrations: PaginatedRegistrations;
    statusCounts: Record<string, number>;
    activeStatus: Filter;
}) {
    usePoll(5000, {
        only: ['registrations', 'statusCounts', 'eventNavigation'],
    });
    return (
        <>
            <Head title={`Registrations - ${event.title}`} />
            <main className="mx-auto w-full max-w-375 space-y-6 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div><h1 className="text-3xl font-bold tracking-tight">Registrations</h1><p className="mt-1 text-muted-foreground">{event.title}{event.capacity === null ? '' : ` · ${(statusCounts.confirmed ?? 0) + (statusCounts.pending ?? 0)} confirmed/pending of ${event.capacity} places`}</p></div>
                    <div className="flex flex-wrap items-center gap-3"><div className="rounded-lg border px-4 py-3 text-sm"><span className="text-muted-foreground">Approval: </span><span className="font-medium">{event.registration_requires_approval ? 'Required' : 'Automatic'}</span></div><Button asChild variant="outline"><Link href={attendeesIndex.url(event.id)}>Attendee management</Link></Button></div>
                </header>
                <nav aria-label="Registration filters" className="flex flex-wrap gap-2">
                    {filters.map((filter) => { const count = filter.value === 'all' ? Object.values(statusCounts).reduce((total, value) => total + value, 0) : (statusCounts[filter.value] ?? 0); return <Button key={filter.value} asChild variant={activeStatus === filter.value ? 'default' : 'outline'} size="sm"><Link href={registrationsIndex.url(event.id, { query: filter.value === 'all' ? {} : { status: filter.value } })}>{filter.label} ({count})</Link></Button>; })}
                </nav>
                {registrations.data.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center"><p className="font-medium">No registrations found</p><p className="mt-1 text-sm text-muted-foreground">Registrations will appear here when attendees sign up.</p></div> : <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-275 text-sm"><thead className="bg-muted/40 text-left"><tr className="border-b"><th className="px-4 py-3 font-medium">Attendee</th><th className="px-4 py-3 font-medium">Registered</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Ticket delivery</th><th className="px-4 py-3 font-medium">Details</th><th className="px-4 py-3 text-right font-medium">Actions</th></tr></thead><tbody>{registrations.data.map((registration) => <tr key={registration.id} className="border-b align-top last:border-b-0"><td className="px-4 py-4"><p className="font-medium">{registration.name}</p><a href={`mailto:${registration.email}`} className="text-muted-foreground hover:text-foreground">{registration.email}</a></td><td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{formatDate(registration.registered_at)}</td><td className="px-4 py-4"><Badge variant="outline" className={statusClass(registration.status)}>{registration.status}</Badge></td><td className="px-4 py-4">{registration.status === 'confirmed' ? <div className="space-y-1"><Badge variant="outline" className={registration.ticket_email?.status === 'sent' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>{registration.ticket_email?.status ?? 'Not sent'}</Badge>{registration.ticket_email && <p className="text-xs text-muted-foreground">Attempts: {registration.ticket_email.attempt_count}</p>}</div> : <span className="text-muted-foreground">Available after confirmation</span>}</td><td className="px-4 py-4"><RegistrationDetails registration={registration} /></td><td className="px-4 py-4 text-right"><RegistrationActions eventId={event.id} registration={registration} /></td></tr>)}</tbody></table></div>}
                {registrations.links.length > 3 && <nav aria-label="Registration pages" className="flex flex-wrap justify-center gap-2 pt-4">{registrations.links.map((link, index) => <Button key={`${link.label}-${index}`} asChild size="sm" variant={link.active ? 'default' : 'outline'} disabled={!link.url}><Link href={link.url ?? '#'}>{link.label.replace(/<[^>]*>/g, '').replace('&laquo;', '«').replace('&raquo;', '»')}</Link></Button>)}</nav>}
            </main>
        </>
    );
}
