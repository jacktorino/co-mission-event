import { type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import EventCommunicationController from '@/actions/App/Http/Controllers/EventCommunicationController';
import { myEvents as myEventsRoute } from '@/routes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';

export default function EventNotifications({
    event,
    recipientCount,
}: {
    event: { id: number; title: string };
    recipientCount: number;
}) {
    const form = useForm({ subject: '', message: '' });

    function submit(eventTarget: FormEvent<HTMLFormElement>): void {
        eventTarget.preventDefault();
        form.post(EventCommunicationController.sendAnnouncement.url(event.id), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <>
            <Head title={`Announcements · ${event.title}`} />
            <main className="mx-auto min-h-screen w-full max-w-3xl space-y-8 px-4 py-10 sm:px-6">
                <header className="space-y-2">
                    <Link
                        href={myEventsRoute()}
                        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                    >
                        Event Management
                    </Link>
                    <h1 className="text-3xl font-bold tracking-tight">
                        Notifications &amp; communication
                    </h1>
                    <p className="text-muted-foreground">{event.title}</p>
                </header>

                <section className="space-y-2 rounded-xl border p-5">
                    <h2 className="font-semibold">Email an announcement</h2>
                    <p className="text-sm text-muted-foreground">
                        This will be emailed and added to the attendee inbox for{' '}
                        {recipientCount}{' '}
                        {recipientCount === 1 ? 'registrant' : 'registrants'}.
                    </p>
                </section>

                <form
                    onSubmit={submit}
                    className="grid gap-5 rounded-xl border p-5"
                >
                    <div className="grid gap-2">
                        <Label htmlFor="announcement-subject">
                            Announcement subject
                        </Label>
                        <Input
                            id="announcement-subject"
                            value={form.data.subject}
                            onChange={(inputEvent) =>
                                form.setData('subject', inputEvent.target.value)
                            }
                            maxLength={150}
                            required
                        />
                        <InputError message={form.errors.subject} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="announcement-message">Message</Label>
                        <textarea
                            id="announcement-message"
                            value={form.data.message}
                            onChange={(inputEvent) =>
                                form.setData('message', inputEvent.target.value)
                            }
                            maxLength={5000}
                            rows={8}
                            required
                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                        />
                        <InputError message={form.errors.message} />
                    </div>
                    <div>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing
                                ? 'Sending...'
                                : 'Send announcement'}
                        </Button>
                    </div>
                </form>

                <Button asChild variant="outline">
                    <Link href={myEventsRoute()}>Back to events</Link>
                </Button>
            </main>
        </>
    );
}
