import { Form, Head, Link } from '@inertiajs/react';
import OrganizationSpeakerController from '@/actions/App/Http/Controllers/OrganizationSpeakerController';
import { OrganizationShell } from '@/components/organization-shell';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { FileDropzone } from '@/components/file-dropzone';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type SpeakerSession = {
    event_id: number;
    event_title: string;
    schedule_url: string;
    title: string;
    description: string | null;
    day_date: string;
    starts_at: string;
    timezone: string;
};

type Speaker = {
    id: number;
    name: string;
    affiliation: string | null;
    biography: string | null;
    photo_url: string | null;
    sessions_count: number;
    sessions: SpeakerSession[];
};

function formatSessionDate(session: SpeakerSession): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
        timeZone: session.timezone,
    }).format(new Date(session.starts_at));
}

export default function OrganizationSpeakers({
    speakers,
    permissions,
}: {
    speakers: Speaker[];
    permissions: {
        manageStaff: boolean;
        manageDepartments: boolean;
        manageEventFeatures: boolean;
        viewAnalytics: boolean;
    };
}) {
    return (
        <>
            <Head title="Speakers" />
            <OrganizationShell active="speakers" permissions={permissions}>
                <div className="space-y-8">
                    <Heading
                        title="Speakers & presenters"
                        description="Create reusable speaker profiles, then assign them to event sessions."
                    />

                    <Form
                        {...OrganizationSpeakerController.store.form()}
                        encType="multipart/form-data"
                        className="grid max-w-4xl gap-4 rounded-xl border p-5 sm:grid-cols-2"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="speaker-name">Name</Label>
                                    <Input
                                        id="speaker-name"
                                        name="name"
                                        maxLength={150}
                                        required
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="speaker-affiliation">
                                        Organization
                                    </Label>
                                    <Input
                                        id="speaker-affiliation"
                                        name="affiliation"
                                        maxLength={255}
                                        placeholder="Company, university, or group"
                                    />
                                    <InputError message={errors.affiliation} />
                                </div>
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="speaker-biography">
                                        Biography
                                    </Label>
                                    <textarea
                                        id="speaker-biography"
                                        name="biography"
                                        rows={4}
                                        maxLength={10000}
                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                    />
                                    <InputError message={errors.biography} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="speaker-photo">
                                        Profile photograph
                                    </Label>
                                    <FileDropzone
                                        id="speaker-photo"
                                        name="photo"
                                        accept="image/jpeg,image/png,image/webp"
                                        description="JPG, PNG, or WebP profile photo"
                                    />
                                    <InputError message={errors.photo} />
                                </div>
                                <div className="flex items-end sm:justify-end">
                                    <Button type="submit" disabled={processing}>
                                        {processing
                                            ? 'Creating…'
                                            : 'Add speaker'}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>

                    {speakers.length === 0 ? (
                        <div className="max-w-4xl rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            No speaker profiles yet. Add one above to assign
                            presenters to your event sessions.
                        </div>
                    ) : (
                        <div className="grid max-w-4xl gap-5">
                            {speakers.map((speaker) => (
                                <article
                                    key={speaker.id}
                                    className="space-y-5 rounded-xl border p-5"
                                >
                                    <div className="flex items-start gap-4">
                                        {speaker.photo_url ? (
                                            <img
                                                src={speaker.photo_url}
                                                alt={`${speaker.name} profile`}
                                                className="size-16 shrink-0 rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-xl font-semibold text-muted-foreground">
                                                {speaker.name
                                                    .slice(0, 1)
                                                    .toUpperCase()}
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <h2 className="font-semibold">
                                                {speaker.name}
                                            </h2>
                                            <p className="text-sm text-muted-foreground">
                                                {speaker.affiliation ??
                                                    'No organization listed'}
                                            </p>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {speaker.sessions_count}{' '}
                                                presentation
                                                {speaker.sessions_count === 1
                                                    ? ''
                                                    : 's'}{' '}
                                                assigned
                                            </p>
                                        </div>
                                    </div>

                                    <Form
                                        {...OrganizationSpeakerController.update.form(
                                            speaker.id,
                                        )}
                                        encType="multipart/form-data"
                                        className="grid gap-4 sm:grid-cols-2"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor={`speaker-${speaker.id}-name`}
                                                    >
                                                        Name
                                                    </Label>
                                                    <Input
                                                        id={`speaker-${speaker.id}-name`}
                                                        name="name"
                                                        defaultValue={
                                                            speaker.name
                                                        }
                                                        maxLength={150}
                                                        required
                                                    />
                                                    <InputError
                                                        message={errors.name}
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor={`speaker-${speaker.id}-affiliation`}
                                                    >
                                                        Organization
                                                    </Label>
                                                    <Input
                                                        id={`speaker-${speaker.id}-affiliation`}
                                                        name="affiliation"
                                                        defaultValue={
                                                            speaker.affiliation ??
                                                            ''
                                                        }
                                                        maxLength={255}
                                                    />
                                                    <InputError
                                                        message={
                                                            errors.affiliation
                                                        }
                                                    />
                                                </div>
                                                <div className="grid gap-2 sm:col-span-2">
                                                    <Label
                                                        htmlFor={`speaker-${speaker.id}-biography`}
                                                    >
                                                        Biography
                                                    </Label>
                                                    <textarea
                                                        id={`speaker-${speaker.id}-biography`}
                                                        name="biography"
                                                        rows={4}
                                                        defaultValue={
                                                            speaker.biography ??
                                                            ''
                                                        }
                                                        maxLength={10000}
                                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                    />
                                                    <InputError
                                                        message={
                                                            errors.biography
                                                        }
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label
                                                        htmlFor={`speaker-${speaker.id}-photo`}
                                                    >
                                                        Replace profile
                                                        photograph
                                                    </Label>
                                                    <FileDropzone
                                                        id={`speaker-${speaker.id}-photo`}
                                                        name="photo"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        description="JPG, PNG, or WebP profile photo"
                                                    />
                                                    <InputError
                                                        message={errors.photo}
                                                    />
                                                    {speaker.photo_url && (
                                                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                                                            <input
                                                                type="checkbox"
                                                                name="remove_photo"
                                                                value="1"
                                                            />
                                                            Remove current
                                                            photograph
                                                        </label>
                                                    )}
                                                </div>
                                                <div className="flex items-end sm:justify-end">
                                                    <Button
                                                        type="submit"
                                                        variant="outline"
                                                        disabled={processing}
                                                    >
                                                        Save profile
                                                    </Button>
                                                </div>
                                            </>
                                        )}
                                    </Form>

                                    <section className="space-y-3 border-t pt-4">
                                        <h3 className="font-medium">
                                            Presentation details &amp; session
                                            assignments
                                        </h3>
                                        {speaker.sessions.length === 0 ? (
                                            <p className="text-sm text-muted-foreground">
                                                No sessions assigned yet. Add
                                                this presenter through an event
                                                schedule.
                                            </p>
                                        ) : (
                                            <ul className="grid gap-3">
                                                {speaker.sessions.map(
                                                    (session) => (
                                                        <li
                                                            key={`${session.event_id}-${session.title}-${session.starts_at}`}
                                                            className="rounded-lg bg-muted/40 p-3"
                                                        >
                                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                                <div>
                                                                    <p className="font-medium">
                                                                        {
                                                                            session.title
                                                                        }
                                                                    </p>
                                                                    <p className="text-sm text-muted-foreground">
                                                                        {
                                                                            session.event_title
                                                                        }{' '}
                                                                        ·{' '}
                                                                        {formatSessionDate(
                                                                            session,
                                                                        )}
                                                                    </p>
                                                                </div>
                                                                <Link
                                                                    href={
                                                                        session.schedule_url
                                                                    }
                                                                    className="text-sm font-medium text-primary hover:underline"
                                                                >
                                                                    Edit
                                                                    schedule
                                                                </Link>
                                                            </div>
                                                            {session.description && (
                                                                <p className="mt-2 text-sm whitespace-pre-wrap text-muted-foreground">
                                                                    {
                                                                        session.description
                                                                    }
                                                                </p>
                                                            )}
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        )}
                                    </section>

                                    <Form
                                        {...OrganizationSpeakerController.destroy.form(
                                            speaker.id,
                                        )}
                                    >
                                        {({ errors, processing }) => (
                                            <div className="grid justify-items-start gap-2 border-t pt-4">
                                                <InputError
                                                    message={errors.speaker}
                                                />
                                                <Button
                                                    type="submit"
                                                    variant="destructive"
                                                    disabled={
                                                        processing ||
                                                        speaker.sessions_count >
                                                            0
                                                    }
                                                >
                                                    Delete profile
                                                </Button>
                                            </div>
                                        )}
                                    </Form>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            </OrganizationShell>
        </>
    );
}
