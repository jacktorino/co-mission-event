import { Head, Link, usePage } from "@inertiajs/react";
import {
    ArrowRight,
    ArrowUpRight,
    CalendarDays,
    CheckCircle2,
    MapPin,
    Search,
    Sparkles,
} from "lucide-react";
import AppLogoIcon from "@/components/app-logo-icon";
import { ThemeModeToggle } from "@/components/theme-mode-toggle";
import { dashboard, login, register } from "@/routes";
import events from "@/routes/events";

type PublishedEvent = {
    slug: string;
    title: string;
    description: string | null;
    organization_name: string | null;
    event_type: string | null;
    category: string | null;
    starts_at: string;
    venue: string | null;
    banner_url: string | null;
    public_url: string;
};

type WelcomePageProps = {
    auth: { user: unknown };
    publishedEvents: PublishedEvent[];
};

const categories = [
    ["Business and Corporate", "from-slate-700 to-slate-950"],
    ["Educational and Academic", "from-sky-500 to-indigo-950"],
    ["Entertainment and Cultural", "from-fuchsia-500 to-violet-950"],
    ["Sports and Fitness", "from-amber-300 to-emerald-950"],
    ["Social and Private", "from-orange-300 to-rose-950"],
    ["Government and Political", "from-sky-300 to-slate-900"],
];

function DashboardPreview() {
    return (
        <div className="relative min-h-[50vh] rounded-2xl border border-white/20 bg-[#f8f7ff] p-2 text-foreground shadow-2xl shadow-black/30 ring-1 ring-black/5 dark:border-[#30363d] dark:bg-[#202830] dark:ring-white/5 sm:rounded-3xl sm:p-3">
            <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-[#30363d]">
                <span className="size-2.5 rounded-full bg-rose-400" />
                <span className="size-2.5 rounded-full bg-amber-300" />
                <span className="size-2.5 rounded-full bg-emerald-400" />
                <div className="ml-3 flex h-6 flex-1 items-center rounded-md bg-white px-3 text-[10px] text-slate-600 dark:bg-[#161b22] dark:text-white">
                    comission-event.test/dashboard
                </div>
            </div>
            <div className="grid gap-0 sm:grid-cols-[3.25rem_minmax(0,1fr)]">
                <div className="hidden min-h-[34rem] flex-col items-center gap-5 bg-gradient-to-b from-[#432080] to-[#24104f] py-5 text-white sm:flex">
                    <AppLogoIcon className="size-7" />
                    {[
                        ["⌂", "Home"],
                        ["▦", "Events"],
                        ["▣", "Calendar"],
                        ["▥", "Org."],
                        ["▥", "Analytics"],
                    ].map(([icon, label], index) => (
                        <div
                            key={label}
                            className={`flex flex-col items-center gap-1 text-[7px] ${index === 0 ? "rounded-lg bg-white/15 px-2 py-1.5" : "text-white/65"}`}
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
                    <div className="mx-auto w-full max-w-[1600px] space-y-5 px-4 py-5 sm:space-y-6 sm:px-7 sm:py-7">
                        <div className="relative isolate overflow-hidden rounded-2xl border border-primary-foreground/25 bg-gradient-to-br from-primary via-sidebar-primary to-black/55 px-4 py-5 text-white shadow-lg shadow-primary/30 sm:rounded-3xl sm:px-6 sm:py-6">
                            <div className="pointer-events-none absolute -top-1/2 right-[12%] h-[200%] w-10 rotate-[28deg] bg-gradient-to-r from-transparent via-white/35 to-transparent blur-xl" />
                            <div className="relative z-10 space-y-2">
                                <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                    What event will you create today?
                                </h3>
                                <p className="max-w-xl text-[10px] leading-relaxed text-white/90 sm:text-xs">
                                    Start with a category, choose the event
                                    type, then make it yours with a few details.
                                </p>
                                <div className="flex flex-wrap gap-1.5 text-[8px] sm:text-[9px]">
                                    <span className="rounded-full border border-white/40 bg-black/25 px-2 py-1 font-medium">
                                        12 event categories
                                    </span>
                                    <span className="rounded-full border border-white/40 bg-black/25 px-2 py-1 font-medium">
                                        121 event types
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="relative mx-auto max-w-md">
                            <Search className="absolute top-2.5 left-3 size-3 text-muted-foreground" />
                            <div className="rounded-full border border-slate-200 bg-white py-2 pr-3 pl-8 text-[9px] text-slate-500 shadow-sm dark:border-[#30363d] dark:bg-[#161b22] dark:text-[#8b949e]">
                                Search for a category or event type...
                            </div>
                        </div>
                        <div className="space-y-2">
                            <h4 className="text-sm font-semibold tracking-tight sm:text-base">
                                Choose a category
                            </h4>
                            <p className="text-[8px] text-muted-foreground sm:text-[9px]">
                                Select any card to browse its event types and
                                templates.
                            </p>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                                {categories.map(([label, gradient]) => (
                                    <div
                                        key={label}
                                        className={`relative aspect-[16/11] overflow-hidden rounded-xl border border-white/20 bg-gradient-to-br ${gradient} p-2 text-white shadow-md sm:rounded-2xl`}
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
    );
}

function formatEventDate(date: string): string {
    return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(date));
}

export default function Welcome() {
    const { auth, publishedEvents } = usePage<WelcomePageProps>().props;

    return (
        <>
            <Head title="Create moments that bring people together" />
            <div className="min-h-screen overflow-hidden bg-background text-foreground">
                <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[42rem] bg-[radial-gradient(circle_at_75%_5%,hsl(var(--primary)/0.18),transparent_38%),linear-gradient(180deg,hsl(var(--sidebar-primary)/0.08),transparent_70%)]" />
                <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
                    <Link
                        href="/"
                        className="flex items-center gap-3 font-semibold"
                    >
                        <span className="grid size-10 place-items-center rounded-xl bg-[#24104f] p-1.5 shadow-sm">
                            <AppLogoIcon className="size-full" />
                        </span>
                        <span>Co-Mission</span>
                    </Link>
                    <nav className="flex items-center gap-2 text-sm">
                        <ThemeModeToggle />
                        <Link
                            href={auth.user ? dashboard() : login()}
                            className="hidden rounded-full px-4 py-2 text-muted-foreground transition hover:bg-muted hover:text-foreground sm:inline-flex"
                        >
                            {auth.user ? "Dashboard" : "Log in"}
                        </Link>
                        {!auth.user && (
                            <Link
                                href={register()}
                                className="rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
                            >
                                Get started
                            </Link>
                        )}
                    </nav>
                </header>

                <main className="relative z-10">
                    <section className="mx-auto w-full max-w-7xl space-y-12 px-6 pt-14 pb-20 lg:px-10 lg:pt-20">
                        <div className="mx-auto max-w-4xl text-center">
                            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary">
                                Everything starts with a shared mission
                            </div>
                            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
                                Make every event feel{" "}
                                <span className="bg-gradient-to-r from-primary via-fuchsia-500 to-orange-400 bg-clip-text text-transparent">
                                    unforgettable.
                                </span>
                            </h1>
                            <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                                Co-Mission helps teams create, publish, and run
                                meaningful events from the first idea to the
                                final check-in.
                            </p>
                            <div className="mt-8 flex flex-wrap justify-center gap-3">
                                <Link
                                    href={auth.user ? dashboard() : register()}
                                    className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:bg-primary/90"
                                >
                                    Create your event
                                    <ArrowRight className="size-4" />
                                </Link>
                                <a
                                    href="#published-events"
                                    className="inline-flex items-center rounded-full border px-5 py-3 font-medium transition hover:bg-muted"
                                >
                                    Explore events
                                </a>
                            </div>
                            <div className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                                {[
                                    "Event planning",
                                    "Team permissions",
                                    "Public registration",
                                ].map((item) => (
                                    <span
                                        key={item}
                                        className="inline-flex items-center gap-1.5"
                                    >
                                        <CheckCircle2 className="size-3.5 text-emerald-600" />
                                        {item}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div className="relative mx-auto min-h-[50vh] w-full max-w-6xl">
                            <div className="absolute -inset-10 -z-10 rounded-[3rem] bg-primary/25 blur-3xl" />
                            <DashboardPreview />
                        </div>
                    </section>

                    <section
                        id="published-events"
                        className="border-t bg-muted/20 px-6 py-20 lg:px-10"
                    >
                        <div className="mx-auto max-w-7xl">
                            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                                <div>
                                    <p className="text-sm font-medium text-primary">
                                        Open to everyone
                                    </p>
                                    <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                                        Discover what is happening next
                                    </h2>
                                    <p className="mt-2 max-w-2xl text-muted-foreground">
                                        Find a published event, view its
                                        details, and register in a few clicks.
                                    </p>
                                </div>
                                <span className="rounded-full border bg-background px-3 py-1.5 text-sm text-muted-foreground">
                                    {publishedEvents.length} published events
                                </span>
                            </div>
                            {publishedEvents.length > 0 ? (
                                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                    {publishedEvents.map((event) => (
                                        <Link
                                            key={event.slug}
                                            href={
                                                event.public_url ||
                                                events.show(event.slug).url
                                            }
                                            className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                                        >
                                            <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-primary via-fuchsia-600 to-indigo-950">
                                                {event.banner_url && (
                                                    <img
                                                        src={event.banner_url}
                                                        alt=""
                                                        className="size-full object-cover transition duration-500 group-hover:scale-105"
                                                    />
                                                )}
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                                                <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-primary">
                                                    {event.category ||
                                                        "Featured event"}
                                                </span>
                                                <ArrowUpRight className="absolute right-3 bottom-3 size-5 text-white" />
                                            </div>
                                            <div className="space-y-3 p-5">
                                                <div>
                                                    <p className="text-xs text-primary">
                                                        {event.organization_name ||
                                                            "Co-Mission community"}
                                                    </p>
                                                    <h3 className="mt-1 line-clamp-2 text-lg font-semibold group-hover:text-primary">
                                                        {event.title}
                                                    </h3>
                                                </div>
                                                <div className="space-y-1.5 text-sm text-muted-foreground">
                                                    <p className="flex items-center gap-2">
                                                        <CalendarDays className="size-4 text-primary" />
                                                        {formatEventDate(
                                                            event.starts_at,
                                                        )}
                                                    </p>
                                                    {event.venue && (
                                                        <p className="flex items-center gap-2 truncate">
                                                            <MapPin className="size-4 text-primary" />
                                                            {event.venue}
                                                        </p>
                                                    )}
                                                </div>
                                                <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                                                    View event and register
                                                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                                                </span>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-dashed bg-card p-12 text-center text-muted-foreground">
                                    Published events will appear here soon.
                                </div>
                            )}
                        </div>
                    </section>
                </main>

                <footer className="border-t px-6 py-8 lg:px-10">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
                        <span>© {new Date().getFullYear()} Co-Mission</span>
                        <span>Plan together. Show up together.</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
