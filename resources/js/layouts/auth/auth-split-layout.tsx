import { Link, usePage } from '@inertiajs/react';
import { CalendarDays, CheckCircle2, Search } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="min-h-svh bg-muted/30 lg:grid lg:grid-cols-[minmax(23rem,0.8fr)_minmax(0,1.2fr)]">
            <section className="flex min-h-svh flex-col bg-background px-6 py-8 sm:px-10 lg:px-14 lg:py-10">
                <Link
                    href={home()}
                    className="flex items-center gap-2 text-lg font-medium"
                >
                    <span className="grid size-10 place-items-center rounded-xl bg-[#24104f] p-1.5 shadow-sm">
                        <AppLogoIcon className="size-full" />
                    </span>
                    <span>{name}</span>
                </Link>

                <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center space-y-6 py-12">
                    <Link
                        href={home()}
                        className="flex items-center justify-center lg:hidden"
                    >
                        <span className="grid size-14 place-items-center rounded-2xl bg-[#24104f] p-2 shadow-sm">
                            <AppLogoIcon className="size-full" />
                        </span>
                    </Link>
                    <div className="flex flex-col items-start gap-2 text-left">
                        <h1 className="text-xl font-medium">{title}</h1>
                        <p className="text-sm text-balance text-muted-foreground">
                            {description}
                        </p>
                    </div>
                    {children}
                </div>
            </section>

            <section className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-sidebar-primary to-[#160b35] p-8 text-primary-foreground lg:flex lg:flex-col lg:justify-center xl:p-14">
                <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-fuchsia-400/20 blur-3xl" />
                <div className="relative mx-auto w-full max-w-4xl space-y-8">
                    <div className="max-w-xl space-y-3">
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
                            <CheckCircle2 className="size-3.5" />
                            Your events, all in one place
                        </span>
                        <h2 className="text-3xl font-semibold tracking-tight xl:text-5xl">
                            Turn every gathering into a shared mission.
                        </h2>
                        <p className="max-w-lg text-sm leading-6 text-white/70 xl:text-base">
                            Coordinate your team, manage attendees, and see the
                            full picture from one calm, focused dashboard.
                        </p>
                    </div>
                    <div className="relative rounded-2xl border border-white/20 bg-[#f8f7ff] p-2 text-foreground shadow-2xl shadow-black/30 dark:border-[#30363d] dark:bg-[#202830] dark:ring-1 dark:ring-white/5 sm:p-3">
                        <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-[#30363d]">
                            <span className="size-2.5 rounded-full bg-rose-400" />
                            <span className="size-2.5 rounded-full bg-amber-300" />
                            <span className="size-2.5 rounded-full bg-emerald-400" />
                <div className="ml-3 flex h-6 flex-1 items-center rounded-md bg-white px-3 text-[10px] text-slate-600 dark:bg-[#161b22] dark:text-white">
                                comission-event.test/dashboard
                            </div>
                        </div>
                        <div className="grid gap-0 sm:grid-cols-[3.25rem_minmax(0,1fr)]">
                            <div className="hidden min-h-[22rem] flex-col items-center gap-4 bg-gradient-to-b from-[#432080] to-[#24104f] py-4 text-white sm:flex">
                                <AppLogoIcon className="size-7" />
                                {[
                                    ['⌂', 'Home'],
                                    ['▦', 'Events'],
                                    ['▣', 'Calendar'],
                                    ['▥', 'Org.'],
                                    ['▥', 'Analytics'],
                                ].map(([icon, label], index) => (
                                    <div
                                        key={label}
                                        className={`flex flex-col items-center gap-1 text-[7px] ${index === 0 ? 'rounded-lg bg-white/15 px-2 py-1.5' : 'text-white/65'}`}
                                    >
                                        <span className="text-base leading-none">
                                            {icon}
                                        </span>
                                        <span>{label}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="min-w-0 bg-white dark:bg-[#202830]">
                                <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2.5 text-[9px] font-medium dark:border-[#30363d]">
                                    <span>University of the Visayas</span>
                                    <span className="text-muted-foreground">☾</span>
                                </div>
                                <div className="mx-auto w-full max-w-[1600px] space-y-4 px-3 py-4 sm:space-y-5 sm:px-5 sm:py-6">
                                    <div className="relative isolate overflow-hidden rounded-2xl border border-primary-foreground/25 bg-gradient-to-br from-primary via-sidebar-primary to-black/55 px-4 py-5 text-white shadow-lg shadow-primary/30 sm:rounded-3xl sm:px-6 sm:py-6">
                                        <div aria-hidden="true" className="pointer-events-none absolute -top-1/2 right-[12%] h-[200%] w-10 rotate-[28deg] bg-gradient-to-r from-transparent via-white/35 to-transparent blur-xl" />
                                        <div aria-hidden="true" className="pointer-events-none absolute -top-1/2 right-[15%] h-[200%] w-2 rotate-[28deg] bg-gradient-to-r from-transparent via-white/60 to-transparent blur-sm" />
                                        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
                                            <div className="max-w-2xl space-y-2">
                                                <h3 className="text-xl font-bold tracking-tight sm:text-2xl">
                                                    What event will you create today?
                                                </h3>
                                                <p className="max-w-xl text-[10px] leading-relaxed text-white/90 sm:text-xs">
                                                    Start with a category, choose the event type, then make it yours with a few details.
                                                </p>
                                                <div className="flex flex-wrap gap-1.5 text-[8px] sm:text-[9px]">
                                                    <span className="rounded-full border border-white/40 bg-black/25 px-2 py-1 font-medium shadow-sm backdrop-blur-sm">
                                                        12 event categories
                                                    </span>
                                                    <span className="rounded-full border border-white/40 bg-black/25 px-2 py-1 font-medium shadow-sm backdrop-blur-sm">
                                                        121 event types
                                                    </span>
                                                </div>
                                            </div>
                                            <button className="hidden shrink-0 items-center gap-1 rounded-md border border-white/70 bg-white px-2.5 py-2 text-[8px] font-medium text-primary shadow-sm sm:flex">
                                                <CalendarDays className="size-3" />
                                                My events
                                                <span className="text-xs">→</span>
                                            </button>
                                        </div>
                                    </div>
                                    <div className="relative mx-auto max-w-md">
                                        <Search className="absolute top-2.5 left-3 size-3 text-muted-foreground" />
                                        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-2 pr-3 pl-8 text-[9px] text-slate-500 shadow-sm dark:border-[#30363d] dark:bg-[#161b22] dark:text-[#8b949e]">
                                            Search for a category or event type...
                                        </div>
                                    </div>
                                    <div className="mt-6 space-y-2 sm:mt-8">
                                        <div className="mb-3 flex items-end justify-between gap-3">
                                            <div>
                                                <h4 className="text-sm font-semibold tracking-tight sm:text-base">
                                                    Choose a category
                                                </h4>
                                                <p className="mt-1 text-[8px] text-muted-foreground sm:text-[9px]">
                                                    Select any card to browse its event types and templates.
                                                </p>
                                            </div>
                                            <span className="hidden items-center gap-1 text-[8px] text-muted-foreground sm:inline-flex">
                                                <span className="size-1.5 rounded-full bg-green-600" />
                                                Click a card to explore
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-6">
                                            {[
                                                ['Business and Corporate', 'from-slate-700 to-slate-950'],
                                                ['Educational and Academic', 'from-sky-500 to-indigo-950'],
                                                ['Entertainment and Cultural', 'from-fuchsia-500 to-violet-950'],
                                                ['Sports and Fitness', 'from-amber-300 to-emerald-950'],
                                                ['Social and Private', 'from-orange-300 to-rose-950'],
                                                ['Government and Political', 'from-sky-300 to-slate-900'],
                                            ].map(([label, gradient]) => (
                                                <div
                                                    key={label}
                                                    className={`group relative aspect-[16/11] overflow-hidden rounded-xl border border-white/20 bg-gradient-to-br ${gradient} p-2 text-white shadow-md sm:rounded-2xl`}
                                                >
                                                    <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                                                    <span className="absolute inset-x-2 bottom-2 text-[7px] font-semibold leading-3 drop-shadow sm:text-[8px]">
                                                        {label}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
