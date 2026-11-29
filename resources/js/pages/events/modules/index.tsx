import { type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Blocks, Check } from 'lucide-react';

import { updateModules as updateEventModules } from '@/actions/App/Http/Controllers/EventModuleController';
import { Button } from '@/components/ui/button';

type EventModule = {
    key: string;
    label: string;
    description: string;
    enabled: boolean;
    url: string;
};

export default function EventModules({
    event,
    modules,
}: {
    event: { id: number; title: string };
    modules: EventModule[];
}) {
    const form = useForm({
        modules: modules
            .filter((module) => module.enabled)
            .map((module) => module.key),
    });

    function toggleModule(moduleKey: string, enabled: boolean): void {
        form.setData(
            'modules',
            enabled
                ? [...form.data.modules, moduleKey]
                : form.data.modules.filter((key) => key !== moduleKey),
        );
    }

    function saveModules(eventTarget: FormEvent<HTMLFormElement>): void {
        eventTarget.preventDefault();
        form.put(updateEventModules.url(event.id), { preserveScroll: true });
    }

    return (
        <>
            <Head title={`Special modules · ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
                <header className="space-y-3">
                    <Link
                        href="/my-events"
                        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        Back to Event Management
                    </Link>
                    <div>
                        <p className="text-sm font-medium text-primary">
                            {event.title}
                        </p>
                        <h1 className="text-3xl font-bold tracking-tight">
                            Specialised event modules
                        </h1>
                        <p className="mt-1 max-w-2xl text-muted-foreground">
                            Turn on only the tools this event needs. Each module
                            has its own workspace for records, and turning one
                            off keeps its data for later.
                        </p>
                    </div>
                </header>

                <form onSubmit={saveModules} className="space-y-6">
                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {modules.map((module) => {
                            const isEnabled = form.data.modules.includes(
                                module.key,
                            );

                            return (
                                <article
                                    key={module.key}
                                    className={`flex flex-col gap-4 rounded-xl border p-5 ${isEnabled ? 'border-primary/50 bg-primary/[0.02]' : ''}`}
                                >
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex items-start gap-3">
                                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                                                <Blocks className="size-5" />
                                            </span>
                                            <div>
                                                <h2 className="font-semibold">
                                                    {module.label}
                                                </h2>
                                                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                                                    {module.description}
                                                </p>
                                            </div>
                                        </div>
                                        <label className="flex shrink-0 items-center gap-2 text-xs font-medium">
                                            <input
                                                type="checkbox"
                                                checked={isEnabled}
                                                onChange={(change) =>
                                                    toggleModule(
                                                        module.key,
                                                        change.target.checked,
                                                    )
                                                }
                                                className="size-4 accent-primary"
                                                aria-label={`Enable ${module.label}`}
                                            />
                                            {isEnabled ? 'On' : 'Off'}
                                        </label>
                                    </div>
                                    <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
                                        {isEnabled && module.enabled ? (
                                            <Link
                                                href={module.url}
                                                className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                                            >
                                                <Check className="size-4" />
                                                Open workspace
                                            </Link>
                                        ) : isEnabled ? (
                                            <span className="text-sm text-muted-foreground">
                                                Save changes to open workspace
                                            </span>
                                        ) : (
                                            <span className="text-sm text-muted-foreground">
                                                Enable to open workspace
                                            </span>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </section>

                    <div className="flex flex-wrap items-center gap-3">
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Saving…' : 'Save modules'}
                        </Button>
                        <span className="text-sm text-muted-foreground">
                            {form.data.modules.length} module
                            {form.data.modules.length === 1 ? '' : 's'} enabled
                        </span>
                    </div>
                </form>
            </main>
        </>
    );
}
