import {
    useMemo,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
} from "react";
import { Link, useForm } from "@inertiajs/react";
import {
    ArrowLeft,
    ArrowRight,
    CalendarDays,
    ChevronRight,
    Plus,
    Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/file-dropzone";
import {
    GoogleLocationPicker,
    type GoogleLocation,
} from "@/components/google-location-picker";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    DateTimePicker,
    type AvailabilityBooking,
} from "@/components/date-time-picker";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    RegistrationQuestionBuilder,
    type RegistrationQuestion,
} from "@/components/registration-question-builder";
import { store as storeEvent } from "@/actions/App/Http/Controllers/EventController";
import { myEvents } from "@/routes";
import { prepareEventImageUpload } from "@/lib/prepare-event-image";

type TemplateFieldType =
    | "text"
    | "url"
    | "textarea"
    | "datetime-local"
    | "select"
    | "number";
type TemplateFieldDefinition = {
    label: string;
    type: TemplateFieldType;
    required?: boolean;
    options?: Record<string, string>;
};
type TemplateSection = {
    label: string;
    type?: "repeater";
    fields: Record<string, TemplateFieldDefinition>;
};
type EventTemplate = {
    label: string;
    sections: Record<string, TemplateSection>;
};
type EventType = {
    id: number;
    category_id: number;
    name: string;
    slug: string;
    template: string;
};
type EventVenue = {
    id: number;
    name: string;
    type: "physical" | "online" | "hybrid";
    capacity: number | null;
};
type DemoEventSuggestion = {
    title: string;
    description: string;
};

const DEMO_EVENT_SUGGESTIONS: DemoEventSuggestion[] = [
    {
        title: "Hackathon 2027",
        description:
            "A 24-hour coding competition where students, developers, and technology enthusiasts collaborate to create innovative solutions.",
    },
    {
        title: "Annual Leadership Summit 2027",
        description:
            "A one-day leadership summit featuring keynote talks, panel discussions, and practical workshops for emerging leaders.",
    },
    {
        title: "Community Skills Workshop",
        description:
            "An interactive workshop that helps participants learn practical skills through guided demonstrations and hands-on activities.",
    },
    {
        title: "Technology and Innovation Conference",
        description:
            "A professional conference bringing together innovators, researchers, and industry leaders to share ideas and build connections.",
    },
    {
        title: "Annual Recognition Ceremony",
        description:
            "A formal ceremony celebrating the achievements and contributions of our community members, partners, and volunteers.",
    },
];
type Category = {
    id: number;
    name: string;
    slug: string;
    color: string;
    image: string | null;
    types: EventType[];
};
type Pick = { category: Category; type: EventType | null };
type TemplateScalar = string | number | boolean | null;
type TemplateSectionValue =
    | TemplateScalar
    | Record<string, TemplateScalar>
    | Array<Record<string, TemplateScalar>>;
type EventFormData = {
    event_type_id: number | "";
    category_id: number | "";
    custom_type: string;
    title: string;
    description: string;
    venue: string;
    venue_ids: number[];
    location_latitude: number | null;
    location_longitude: number | null;
    location_place_id: string;
    starts_at: string;
    ends_at: string;
    capacity: string;
    timezone: string;
    visibility: "public" | "private";
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    banner: File | null;
    template_data: Record<string, TemplateSectionValue>;
};

// Virtual "Other" type (id 0). It is not stored; the server maps it to the category's general type.
const OTHER: EventType = {
    id: 0,
    category_id: 0,
    name: "Other",
    slug: "other",
    template: "general",
};

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-1.5">
            <Label>{label}</Label>
            {children}
            {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
    );
}

function TemplateFieldInput({
    id,
    field,
    value,
    error,
    onChange,
    availabilityBookings,
    venueName,
    timezone,
}: {
    id: string;
    field: TemplateFieldDefinition;
    value: string;
    error?: string;
    onChange: (value: string) => void;
    availabilityBookings: AvailabilityBooking[];
    venueName: string;
    timezone: string;
}) {
    return (
        <Field label={field.label} error={error}>
            {field.type === "textarea" ? (
                <textarea
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    required={field.required}
                    rows={3}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                />
            ) : field.type === "datetime-local" ? (
                <DateTimePicker
                    id={id}
                    value={value}
                    onChange={onChange}
                    ariaLabel={field.label}
                    timezone={timezone}
                    bookings={availabilityBookings}
                    venueNames={[venueName]}
                    required={field.required}
                    clearable={!field.required}
                />
            ) : field.type === "select" ? (
                <Select
                    value={value}
                    onValueChange={onChange}
                    required={field.required}
                >
                    <SelectTrigger aria-label={field.label} className="w-full">
                        <SelectValue
                            placeholder={`Select ${field.label.toLowerCase()}`}
                        />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.entries(field.options ?? {})
                            .filter(([optionValue]) => optionValue !== "")
                            .map(([optionValue, optionLabel]) => (
                                <SelectItem
                                    key={optionValue}
                                    value={optionValue}
                                >
                                    {optionLabel}
                                </SelectItem>
                            ))}
                    </SelectContent>
                </Select>
            ) : (
                <Input
                    type={field.type}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    required={field.required}
                />
            )}
        </Field>
    );
}

export default function Dashboard({
    categories,
    templates,
    availabilityBookings,
    venues,
}: {
    categories: Category[];
    templates: Record<string, EventTemplate>;
    availabilityBookings: AvailabilityBooking[];
    venues: EventVenue[];
}) {
    const [pick, setPick] = useState<Pick | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [q, setQ] = useState("");
    const [typeQ, setTypeQ] = useState("");
    const [failed, setFailed] = useState<Set<number>>(new Set());
    const [isPreparingBanner, setIsPreparingBanner] = useState(false);
    const [locationAddress, setLocationAddress] = useState("");
    const bannerSelectionId = useRef(0);

    const form = useForm<EventFormData>({
        event_type_id: "",
        category_id: "",
        custom_type: "",
        title: "",
        description: "",
        venue: "",
        venue_ids: [],
        location_latitude: null,
        location_longitude: null,
        location_place_id: "",
        starts_at: "",
        ends_at: "",
        capacity: "",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        visibility: "public",
        registration_requires_approval: false,
        registration_questions: [],
        banner: null,
        template_data: {},
    });

    // Page-level search across all categories
    const matches = useMemo(() => {
        const term = q.trim().toLowerCase();
        if (!term) return [];
        return categories.flatMap((c) =>
            c.types
                .filter((t) => t.name.toLowerCase().includes(term))
                .map((t) => ({ type: t, category: c })),
        );
    }, [q, categories]);

    const category = pick?.category;
    const type = pick?.type;
    const template = type
        ? (templates[type.template] ?? templates.general)
        : null;
    const isOther = type?.id === 0;
    const selectedVenueNames = venues
        .filter((venue) => form.data.venue_ids.includes(venue.id))
        .map((venue) => venue.name);
    const applyDemoSuggestion = (suggestion: DemoEventSuggestion): void => {
        form.setData((current) => ({
            ...current,
            title: suggestion.title,
            description: suggestion.description,
        }));
    };
    const bannerOk = category?.image && !failed.has(category.id);
    const totalEventTypes = categories.reduce(
        (total, currentCategory) => total + currentCategory.types.length,
        0,
    );

    // Modal-level search within one category
    const filteredTypes = useMemo(() => {
        if (!category) return [];
        const term = typeQ.trim().toLowerCase();
        return term
            ? category.types.filter((t) => t.name.toLowerCase().includes(term))
            : category.types;
    }, [category, typeQ]);

    const discardDraft = () => {
        bannerSelectionId.current += 1;
        setIsPreparingBanner(false);
        setPick(null);
        setIsDialogOpen(false);
        setTypeQ("");
        form.reset();
        form.clearErrors();
    };

    const choose = (cat: Category, t: EventType, custom = "") => {
        if (pick !== null && !isDialogOpen) {
            const isSameCategory = pick.category.id === cat.id;
            const isSameType = pick.type?.id === t.id;

            if (isSameCategory && isSameType) {
                setQ("");
                setTypeQ("");
                setIsDialogOpen(true);

                return;
            }

            if (pick.type !== null || !isSameCategory) {
                if (
                    !window.confirm(
                        "Discard your in-progress event and start a new one?",
                    )
                ) {
                    return;
                }

                discardDraft();
            }
        }

        form.setData((d) => ({
            ...d,
            event_type_id: t.id === 0 ? "" : t.id,
            category_id: cat.id,
            custom_type: t.id === 0 ? custom : "",
            template_data: {},
        }));
        setQ("");
        setTypeQ("");
        setPick({ category: cat, type: t });
        setIsDialogOpen(true);
    };

    const openCategory = (cat: Category) => {
        if (pick !== null && !isDialogOpen) {
            if (pick.category.id === cat.id) {
                setIsDialogOpen(true);

                return;
            }

            if (
                !window.confirm(
                    "Discard your in-progress event and start a new one?",
                )
            ) {
                return;
            }

            discardDraft();
        }

        setTypeQ("");
        setPick({ category: cat, type: null });
        setIsDialogOpen(true);
    };

    const showTypes = (cat: Category) => {
        setTypeQ("");
        setPick({ category: cat, type: null });
    };

    async function selectBanner(file: File | null): Promise<void> {
        const selectionId = bannerSelectionId.current + 1;
        bannerSelectionId.current = selectionId;
        setIsPreparingBanner(file !== null);
        form.clearErrors("banner");
        form.setData("banner", null);

        if (file === null) {
            return;
        }

        try {
            const preparedBanner = await prepareEventImageUpload(file);

            if (selectionId === bannerSelectionId.current) {
                form.setData("banner", preparedBanner);
            }
        } catch (error) {
            if (selectionId === bannerSelectionId.current) {
                form.setError(
                    "banner",
                    error instanceof Error
                        ? error.message
                        : "The banner could not be prepared for upload.",
                );
            }
        } finally {
            if (selectionId === bannerSelectionId.current) {
                setIsPreparingBanner(false);
            }
        }
    }

    const setTemplateSection = (
        sectionKey: string,
        value: TemplateSectionValue,
    ) => {
        form.setData("template_data", {
            ...form.data.template_data,
            [sectionKey]: value,
        });
    };

    function updateLocationAddress(value: string): void {
        setLocationAddress(value);
        form.setData("venue", value);
    }

    function selectEventLocation(location: GoogleLocation | null): void {
        setLocationAddress(location?.address ?? "");
        form.setData("venue", location?.address ?? "");
        form.setData("location_latitude", location?.latitude ?? null);
        form.setData("location_longitude", location?.longitude ?? null);
        form.setData("location_place_id", location?.placeId ?? "");
    }

    const submit = (e: FormEvent) => {
        e.preventDefault();

        if (isPreparingBanner) {
            return;
        }

        const eventsTab = window.open("", "_blank");

        form.transform((d) => ({
            ...d,
            event_type_id: d.event_type_id === "" ? null : d.event_type_id,
            custom_type: isOther ? d.custom_type.trim() : null,
        }));

        form.post(storeEvent.url(), {
            preserveScroll: true,
            onSuccess: () => {
                discardDraft();
                if (eventsTab) {
                    eventsTab.opener = null;
                    eventsTab.location.href = myEvents.url();
                } else {
                    window.location.assign(myEvents.url());
                }
            },
            onError: () => {
                eventsTab?.close();
            },
        });
    };

    const textareaClass =
        "w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring";

    return (
        <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
            <section className="relative isolate overflow-hidden rounded-3xl border border-primary-foreground/25 bg-gradient-to-br from-primary via-sidebar-primary to-black/55 px-6 py-8 text-primary-foreground shadow-lg shadow-primary/30 sm:px-10 sm:py-10">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1/2 right-[12%] h-[200%] w-32 rotate-[28deg] bg-gradient-to-r from-transparent via-primary-foreground/35 to-transparent blur-2xl"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1/2 right-[15%] h-[200%] w-8 rotate-[28deg] bg-gradient-to-r from-transparent via-white/60 to-transparent blur-md"
                />
                <div
                    aria-hidden="true"
                    className="absolute -top-24 right-1/3 -z-10 size-72 rounded-full bg-primary-foreground/15 blur-3xl"
                />
                <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
                    <div className="max-w-2xl space-y-4">
                        <div className="space-y-2">
                            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                                What event will you create today?
                            </h1>
                            <p className="max-w-xl text-sm leading-relaxed text-primary-foreground sm:text-base">
                                Start with a category, choose the event type,
                                then make it yours with a few details.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-primary-foreground">
                            <span className="rounded-full border border-primary-foreground/40 bg-black/25 px-3 py-1.5 font-medium shadow-sm backdrop-blur-sm">
                                {categories.length.toLocaleString()} event{" "}
                                {categories.length === 1
                                    ? "category"
                                    : "categories"}
                            </span>
                            <span className="rounded-full border border-primary-foreground/40 bg-black/25 px-3 py-1.5 font-medium shadow-sm backdrop-blur-sm">
                                {totalEventTypes.toLocaleString()} event types
                            </span>
                        </div>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="shrink-0 border-primary-foreground/70 bg-primary-foreground text-primary hover:bg-primary-foreground/90"
                    >
                        <Link href={myEvents.url()}>
                            <CalendarDays className="size-4" />
                            My events
                            <ArrowRight className="size-4" />
                        </Link>
                    </Button>
                </div>
            </section>

            {pick !== null && !isDialogOpen && (
                <section
                    aria-label="Paused event setup"
                    className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm"
                >
                    <div className="min-w-0">
                        <h2 className="font-semibold">Event setup paused</h2>
                        <p className="text-sm text-muted-foreground">
                            Your details are still here. Continue where you left
                            off
                            {pick.type ? ` with ${pick.type.name}.` : "."}
                        </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <Button
                            type="button"
                            onClick={() => setIsDialogOpen(true)}
                        >
                            Continue setup
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={form.processing}
                            onClick={discardDraft}
                        >
                            Discard
                        </Button>
                    </div>
                </section>
            )}

            <div className="relative mx-auto mt-8 max-w-2xl">
                <Search className="absolute top-3.5 left-4 size-4 text-muted-foreground" />
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search for a category or event type..."
                    aria-label="Search event categories and types"
                    className="w-full rounded-full border bg-background py-3 pr-4 pl-11 shadow-sm transition focus-visible:border-green-600 focus-visible:ring-2 focus-visible:ring-green-600/20 focus-visible:outline-none"
                />
            </div>

            {q ? (
                <div className="mx-auto mt-6 grid max-w-xl gap-2">
                    {matches.map((m) => (
                        <button
                            key={m.type.id}
                            onClick={() => choose(m.category, m.type)}
                            className="flex justify-between rounded-lg border px-4 py-3 text-left hover:bg-accent"
                        >
                            <span>{m.type.name}</span>
                            <span className="text-sm text-muted-foreground">
                                {m.category.name}
                            </span>
                        </button>
                    ))}

                    {matches.length === 0 && (
                        <div className="rounded-lg border border-dashed p-4">
                            <p className="text-sm text-muted-foreground">
                                No event type matches “{q.trim()}”. Create it as
                                your own type in:
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {categories.map((c) => (
                                    <button
                                        key={c.id}
                                        onClick={() =>
                                            choose(c, OTHER, q.trim())
                                        }
                                        className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm hover:bg-accent"
                                    >
                                        <span
                                            className="size-2.5 rounded-full"
                                            style={{ background: c.color }}
                                        />
                                        {c.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <section className="mt-10">
                    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold tracking-tight">
                                Choose a category
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Select any card to browse its event types and
                                templates.
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="size-2 rounded-full bg-green-600" />
                            Click a card to explore
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-6">
                        {categories.map((c) => {
                            const showImage = c.image && !failed.has(c.id);
                            return (
                                <button
                                    key={c.id}
                                    onClick={() => openCategory(c)}
                                    aria-haspopup="dialog"
                                    aria-label={`${c.name}, ${c.types.length} event types. Click to explore.`}
                                    className="group relative aspect-[16/11] overflow-hidden rounded-2xl border border-white/20 text-left shadow-md shadow-slate-950/10 transition duration-300 hover:shadow-xl hover:shadow-slate-950/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-700 motion-safe:hover:-translate-y-1"
                                    style={{
                                        background: `linear-gradient(135deg, ${c.color} 0%, color-mix(in srgb, ${c.color} 62%, #064e3b) 100%)`,
                                    }}
                                >
                                    {showImage && (
                                        <img
                                            src={c.image!}
                                            alt=""
                                            loading="lazy"
                                            onError={() =>
                                                setFailed((prev) =>
                                                    new Set(prev).add(c.id),
                                                )
                                            }
                                            className="absolute inset-0 size-full object-cover transition duration-500 ease-out motion-safe:group-hover:scale-110"
                                        />
                                    )}

                                    <svg
                                        viewBox="0 0 320 220"
                                        preserveAspectRatio="none"
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-0 size-full opacity-45 mix-blend-screen transition duration-500 group-hover:opacity-65"
                                    >
                                        <polygon
                                            points="190,0 320,0 320,105 270,82"
                                            fill="white"
                                            fillOpacity=".16"
                                        />
                                        <polygon
                                            points="225,0 320,0 320,72 286,58"
                                            fill="white"
                                            fillOpacity=".12"
                                        />
                                        <polygon
                                            points="0,145 88,105 142,220 0,220"
                                            fill="white"
                                            fillOpacity=".1"
                                        />
                                        <polygon
                                            points="0,184 72,150 104,220 0,220"
                                            fill="white"
                                            fillOpacity=".12"
                                        />
                                        <polygon
                                            points="242,220 320,152 320,220"
                                            fill="#052e24"
                                            fillOpacity=".42"
                                        />
                                        <polygon
                                            points="270,220 320,176 320,220"
                                            fill="#064e3b"
                                            fillOpacity=".55"
                                        />
                                        <path
                                            d="M190 0 270 82 320 105M0 145l88-40 54 115"
                                            fill="none"
                                            stroke="white"
                                            strokeOpacity=".22"
                                            strokeWidth="1"
                                        />
                                    </svg>

                                    <span className="absolute inset-0 bg-gradient-to-br from-slate-950/10 via-transparent to-slate-950/35" />
                                    <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                                    <span
                                        className="absolute inset-0 opacity-0 mix-blend-multiply transition-opacity duration-300 group-hover:opacity-40 group-focus-visible:opacity-40"
                                        style={{ background: c.color }}
                                    />

                                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 sm:p-4">
                                        <span className="min-w-0">
                                            <span className="block text-sm leading-tight font-bold text-white drop-shadow sm:text-base">
                                                {c.name}
                                            </span>
                                            <span className="mt-1 block text-[11px] text-white/85 sm:text-xs">
                                                {c.types.length} event types
                                            </span>
                                        </span>
                                        <span className="mb-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/15 text-white transition group-hover:bg-white/30 group-focus-visible:bg-white/30">
                                            <ChevronRight className="size-4" />
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            <Dialog
                open={isDialogOpen}
                onOpenChange={(open) => {
                    if (!open && form.processing) {
                        return;
                    }

                    setIsDialogOpen(open);
                }}
            >
                <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 sm:min-h-[34rem] sm:max-w-3xl">
                    {category && (
                        <>
                            {/* banner */}
                            <div
                                className="relative h-48 shrink-0 sm:h-60"
                                style={{ backgroundColor: category.color }}
                            >
                                {bannerOk && (
                                    <img
                                        src={category.image!}
                                        alt=""
                                        className="absolute inset-0 size-full object-cover"
                                    />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/10" />
                                <div className="absolute inset-x-0 bottom-0 p-5 pr-12">
                                    <DialogTitle className="text-2xl font-bold text-white sm:text-3xl">
                                        {type
                                            ? isOther
                                                ? "Your own event type"
                                                : type.name
                                            : category.name}
                                    </DialogTitle>
                                    <DialogDescription className="text-white/85">
                                        {type
                                            ? `${category.name}: ${template?.label ?? "General Event"}`
                                            : "Choose the type of event you want to create"}
                                    </DialogDescription>
                                </div>
                            </div>

                            {/* step 1: pick an event type */}
                            {!type && (
                                <div className="p-6">
                                    <div className="relative mb-4">
                                        <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                        <Input
                                            value={typeQ}
                                            onChange={(e) =>
                                                setTypeQ(e.target.value)
                                            }
                                            placeholder={`Search ${category.name.toLowerCase()} types...`}
                                            className="pl-9"
                                            aria-label="Search event types"
                                        />
                                    </div>

                                    <p className="mb-3 text-sm text-muted-foreground">
                                        {typeQ.trim()
                                            ? `${filteredTypes.length} of ${category.types.length} event types`
                                            : `${category.types.length} event types`}
                                    </p>

                                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                                        {filteredTypes.map((t) => (
                                            <button
                                                key={t.id}
                                                onClick={() =>
                                                    choose(category, t)
                                                }
                                                className="group flex min-h-20 items-center justify-between gap-2 rounded-xl border p-4 text-left font-medium transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring motion-safe:hover:-translate-y-0.5"
                                                style={{
                                                    borderLeft: `4px solid ${category.color}`,
                                                }}
                                            >
                                                <span>{t.name}</span>
                                                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition motion-safe:group-hover:translate-x-1" />
                                            </button>
                                        ))}

                                        {/* Other: always available */}
                                        <button
                                            onClick={() =>
                                                choose(
                                                    category,
                                                    OTHER,
                                                    typeQ.trim(),
                                                )
                                            }
                                            className="group flex min-h-20 items-center justify-between gap-2 rounded-xl border-2 border-dashed p-4 text-left font-medium transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                                        >
                                            <span className="flex flex-col">
                                                <span>Other</span>
                                                <span className="text-xs font-normal text-muted-foreground">
                                                    {typeQ.trim()
                                                        ? `Add “${typeQ.trim()}” as your own`
                                                        : "Can’t find yours? Add your own"}
                                                </span>
                                            </span>
                                            <Plus className="size-4 shrink-0 text-muted-foreground" />
                                        </button>
                                    </div>

                                    {typeQ.trim() &&
                                        filteredTypes.length === 0 && (
                                            <p className="mt-4 text-sm text-muted-foreground">
                                                Nothing matches “{typeQ.trim()}
                                                ”. Use Other to enter your own
                                                type.
                                            </p>
                                        )}
                                </div>
                            )}

                            {/* step 2: event details */}
                            {type && (
                                <form
                                    onSubmit={submit}
                                    className="grid gap-4 p-6"
                                >
                                    {isOther && (
                                        <Field
                                            label="Your event type"
                                            error={
                                                form.errors.custom_type ??
                                                form.errors.category_id
                                            }
                                        >
                                            <Input
                                                value={form.data.custom_type}
                                                onChange={(e) =>
                                                    form.setData(
                                                        "custom_type",
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. Cooking class, Alumni homecoming"
                                                maxLength={80}
                                                autoFocus={
                                                    !form.data.custom_type
                                                }
                                                required
                                            />
                                        </Field>
                                    )}

                                    <Field
                                        label="Event title"
                                        error={form.errors.title}
                                    >
                                        <Input
                                            list="event-title-suggestions"
                                            value={form.data.title}
                                            onChange={(e) =>
                                                form.setData(
                                                    "title",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder={`e.g. ${
                                                isOther
                                                    ? form.data.custom_type ||
                                                      "My event"
                                                    : type.name
                                            } 2027`}
                                            autoFocus={
                                                !isOther ||
                                                !!form.data.custom_type
                                            }
                                            required
                                        />
                                        <datalist id="event-title-suggestions">
                                            {DEMO_EVENT_SUGGESTIONS.map(
                                                (suggestion) => (
                                                    <option
                                                        key={suggestion.title}
                                                        value={suggestion.title}
                                                    />
                                                ),
                                            )}
                                        </datalist>
                                        <div className="grid gap-2 rounded-lg border border-dashed bg-muted/30 p-3">
                                            <p className="text-xs text-muted-foreground">
                                                Need sample content for a demo?
                                                Choose a preset to fill the
                                                title and description.
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {DEMO_EVENT_SUGGESTIONS.map(
                                                    (suggestion) => (
                                                        <Button
                                                            key={suggestion.title}
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() =>
                                                                applyDemoSuggestion(
                                                                    suggestion,
                                                                )
                                                            }
                                                        >
                                                            {suggestion.title}
                                                        </Button>
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    </Field>

                                    <Field
                                        label="Description"
                                        error={form.errors.description}
                                    >
                                        <textarea
                                            value={form.data.description}
                                            onChange={(e) =>
                                                form.setData(
                                                    "description",
                                                    e.target.value,
                                                )
                                            }
                                            rows={3}
                                            placeholder="What is this event about?"
                                            className={textareaClass}
                                        />
                                    </Field>

                                    <Field label="Location">
                                        <GoogleLocationPicker
                                            id="event-location"
                                            value={locationAddress}
                                            onChange={updateLocationAddress}
                                            onSelect={selectEventLocation}
                                            placeholder="Search for the event location"
                                        />
                                    </Field>

                                    <div className="grid gap-3">
                                        <div>
                                            <Label>Event venues</Label>
                                            <p className="text-sm text-muted-foreground">
                                                Select venues already managed by your organization.
                                            </p>
                                        </div>
                                        {venues.length === 0 ? (
                                            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                                No organization venues are available yet. Create one in Venue Management before creating this event.
                                            </p>
                                        ) : (
                                            <div className="grid gap-2 sm:grid-cols-2">
                                                {venues.map((venue) => (
                                                    <label
                                                        key={venue.id}
                                                        className="flex items-start gap-3 rounded-lg border p-3"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={form.data.venue_ids.includes(venue.id)}
                                                            onChange={(change) =>
                                                                form.setData(
                                                                    "venue_ids",
                                                                    change.target.checked
                                                                        ? [...form.data.venue_ids, venue.id]
                                                                        : form.data.venue_ids.filter((id) => id !== venue.id),
                                                                )
                                                            }
                                                            className="mt-1 accent-green-700"
                                                        />
                                                        <span className="text-sm">
                                                            <span className="block font-medium">{venue.name}</span>
                                                            <span className="text-muted-foreground capitalize">
                                                                {venue.type}
                                                                {venue.capacity !== null
                                                                    ? ` · capacity ${venue.capacity}`
                                                                    : ""}
                                                            </span>
                                                        </span>
                                                    </label>
                                                ))}
                                            </div>
                                        )}
                                        {form.errors.venue_ids && (
                                            <p className="text-sm text-destructive">{form.errors.venue_ids}</p>
                                        )}
                                        {form.errors["venue_ids.0"] && (
                                            <p className="text-sm text-destructive">{form.errors["venue_ids.0"]}</p>
                                        )}
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field
                                            label="Starts at"
                                            error={form.errors.starts_at}
                                        >
                                            <DateTimePicker
                                                id="starts_at"
                                                value={form.data.starts_at}
                                                ariaLabel="Starts at"
                                                onChange={(value) =>
                                                    form.setData(
                                                        "starts_at",
                                                        value,
                                                    )
                                                }
                                                timezone={form.data.timezone}
                                                bookings={availabilityBookings}
                                                venueNames={selectedVenueNames}
                                                role="start"
                                                counterpartValue={
                                                    form.data.ends_at
                                                }
                                                required
                                            />
                                        </Field>
                                        <Field
                                            label="Ends at (optional)"
                                            error={form.errors.ends_at}
                                        >
                                            <DateTimePicker
                                                id="ends_at"
                                                value={form.data.ends_at}
                                                ariaLabel="Ends at"
                                                onChange={(value) =>
                                                    form.setData(
                                                        "ends_at",
                                                        value,
                                                    )
                                                }
                                                timezone={form.data.timezone}
                                                bookings={availabilityBookings}
                                                venueNames={selectedVenueNames}
                                                role="end"
                                                counterpartValue={
                                                    form.data.starts_at
                                                }
                                                clearable
                                                placeholder="Optional"
                                            />
                                        </Field>
                                    </div>

                                    <Field
                                        label="Capacity (optional)"
                                        error={form.errors.capacity}
                                    >
                                        <Input
                                            type="number"
                                            min={1}
                                            value={form.data.capacity}
                                            onChange={(e) =>
                                                form.setData(
                                                    "capacity",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Leave empty for no limit"
                                        />
                                    </Field>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field
                                            label="Event time zone"
                                            error={form.errors.timezone}
                                        >
                                            <Input
                                                value={form.data.timezone}
                                                onChange={(e) =>
                                                    form.setData(
                                                        "timezone",
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. Asia/Manila"
                                                required
                                            />
                                        </Field>
                                        <Field
                                            label="Visibility"
                                            error={form.errors.visibility}
                                        >
                                            <Select
                                                value={form.data.visibility}
                                                onValueChange={(value) => {
                                                    if (
                                                        value === "public" ||
                                                        value === "private"
                                                    ) {
                                                        form.setData(
                                                            "visibility",
                                                            value,
                                                        );
                                                    }
                                                }}
                                            >
                                                <SelectTrigger className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="public">
                                                        Public
                                                    </SelectItem>
                                                    <SelectItem value="private">
                                                        Private
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </Field>
                                    </div>

                                    <section className="grid gap-4 rounded-xl border p-5">
                                        <div>
                                            <h2 className="font-semibold">
                                                Registration settings
                                            </h2>
                                            <p className="text-sm text-muted-foreground">
                                                Set approval and custom
                                                questions for attendees.
                                            </p>
                                        </div>
                                        <label className="flex items-start gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={
                                                    form.data
                                                        .registration_requires_approval
                                                }
                                                onChange={(event) =>
                                                    form.setData(
                                                        "registration_requires_approval",
                                                        event.target.checked,
                                                    )
                                                }
                                                className="mt-0.5 accent-green-700"
                                            />
                                            <span>
                                                Require organizer approval
                                                before confirming a registration
                                            </span>
                                        </label>
                                        <RegistrationQuestionBuilder
                                            value={
                                                form.data.registration_questions
                                            }
                                            onChange={(questions) =>
                                                form.setData(
                                                    "registration_questions",
                                                    questions,
                                                )
                                            }
                                            error={Object.entries(form.errors)
                                                .filter(([key]) =>
                                                    key.startsWith(
                                                        "registration_questions",
                                                    ),
                                                )
                                                .map(([, message]) => message)
                                                .join(" ")}
                                        />
                                    </section>

                                    <Field
                                        label="Event banner (optional)"
                                        error={form.errors.banner}
                                    >
                                        <FileDropzone
                                            id="event-banner"
                                            accept="image/jpeg,image/png,image/webp"
                                            disabled={isPreparingBanner}
                                            fileName={form.data.banner?.name}
                                            onFileChange={(
                                                selectedFile,
                                                input,
                                            ) => {
                                                input.value = "";
                                                void selectBanner(selectedFile);
                                            }}
                                            description="JPEG, PNG, or WebP up to 25 MB"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            JPEG, PNG, and WebP images up to 25
                                            MB are optimized before upload.
                                        </p>
                                        {(isPreparingBanner ||
                                            form.data.banner) && (
                                            <p
                                                aria-live="polite"
                                                className="text-xs text-muted-foreground"
                                            >
                                                {isPreparingBanner
                                                    ? "Preparing banner…"
                                                    : `Ready to upload: ${form.data.banner?.name}`}
                                            </p>
                                        )}
                                    </Field>

                                    {Object.entries(
                                        template?.sections ?? {},
                                    ).map(([sectionKey, section]) => {
                                        if (section.type === "repeater") {
                                            const sectionValue =
                                                form.data.template_data[
                                                    sectionKey
                                                ];
                                            const rows = Array.isArray(
                                                sectionValue,
                                            )
                                                ? sectionValue.filter(
                                                      (
                                                          row,
                                                      ): row is Record<
                                                          string,
                                                          TemplateScalar
                                                      > =>
                                                          typeof row ===
                                                              "object" &&
                                                          row !== null &&
                                                          !Array.isArray(row),
                                                  )
                                                : [];

                                            return (
                                                <section
                                                    key={sectionKey}
                                                    className="grid gap-4 rounded-lg border p-4"
                                                >
                                                    <h3 className="font-semibold">
                                                        {section.label}
                                                    </h3>
                                                    {rows.map((row, index) => (
                                                        <div
                                                            key={`${sectionKey}-${index}`}
                                                            className="grid gap-4 rounded-md bg-muted/40 p-3"
                                                        >
                                                            {Object.entries(
                                                                section.fields,
                                                            ).map(
                                                                ([
                                                                    fieldKey,
                                                                    field,
                                                                ]) => (
                                                                    <TemplateFieldInput
                                                                        key={
                                                                            fieldKey
                                                                        }
                                                                        id={`${sectionKey}-${index}-${fieldKey}`}
                                                                        field={
                                                                            field
                                                                        }
                                                                        availabilityBookings={
                                                                            availabilityBookings
                                                                        }
                                                                        venueName={
                                                                            form
                                                                                .data
                                                                                .venue
                                                                        }
                                                                        timezone={
                                                                            form
                                                                                .data
                                                                                .timezone
                                                                        }
                                                                        value={String(
                                                                            row[
                                                                                fieldKey
                                                                            ] ??
                                                                                "",
                                                                        )}
                                                                        error={
                                                                            form
                                                                                .errors[
                                                                                `template_data.${sectionKey}.${index}.${fieldKey}`
                                                                            ]
                                                                        }
                                                                        onChange={(
                                                                            value,
                                                                        ) =>
                                                                            setTemplateSection(
                                                                                sectionKey,
                                                                                rows.map(
                                                                                    (
                                                                                        currentRow,
                                                                                        rowIndex,
                                                                                    ) =>
                                                                                        rowIndex ===
                                                                                        index
                                                                                            ? {
                                                                                                  ...currentRow,
                                                                                                  [fieldKey]:
                                                                                                      value,
                                                                                              }
                                                                                            : currentRow,
                                                                                ),
                                                                            )
                                                                        }
                                                                    />
                                                                ),
                                                            )}
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                className="justify-self-start"
                                                                onClick={() =>
                                                                    setTemplateSection(
                                                                        sectionKey,
                                                                        rows.filter(
                                                                            (
                                                                                _,
                                                                                rowIndex,
                                                                            ) =>
                                                                                rowIndex !==
                                                                                index,
                                                                        ),
                                                                    )
                                                                }
                                                            >
                                                                Remove
                                                            </Button>
                                                        </div>
                                                    ))}
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        className="justify-self-start"
                                                        onClick={() =>
                                                            setTemplateSection(
                                                                sectionKey,
                                                                [...rows, {}],
                                                            )
                                                        }
                                                    >
                                                        Add {section.label}
                                                    </Button>
                                                </section>
                                            );
                                        }

                                        const sectionValue =
                                            form.data.template_data[sectionKey];
                                        const values =
                                            sectionValue &&
                                            typeof sectionValue === "object" &&
                                            !Array.isArray(sectionValue)
                                                ? (sectionValue as Record<
                                                      string,
                                                      TemplateScalar
                                                  >)
                                                : {};

                                        return (
                                            <section
                                                key={sectionKey}
                                                className="grid gap-4 rounded-lg border p-4"
                                            >
                                                <h3 className="font-semibold">
                                                    {section.label}
                                                </h3>
                                                {Object.entries(
                                                    section.fields,
                                                ).map(([fieldKey, field]) => (
                                                    <TemplateFieldInput
                                                        key={fieldKey}
                                                        id={`${sectionKey}-${fieldKey}`}
                                                        field={field}
                                                        availabilityBookings={
                                                            availabilityBookings
                                                        }
                                                        venueName={
                                                            form.data.venue
                                                        }
                                                        timezone={
                                                            form.data.timezone
                                                        }
                                                        value={String(
                                                            values[fieldKey] ??
                                                                "",
                                                        )}
                                                        error={
                                                            form.errors[
                                                                `template_data.${sectionKey}.${fieldKey}`
                                                            ]
                                                        }
                                                        onChange={(value) =>
                                                            setTemplateSection(
                                                                sectionKey,
                                                                {
                                                                    ...values,
                                                                    [fieldKey]:
                                                                        value,
                                                                },
                                                            )
                                                        }
                                                    />
                                                ))}
                                            </section>
                                        );
                                    })}

                                    {form.errors.event_type_id && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.event_type_id}
                                        </p>
                                    )}

                                    <div className="flex items-center justify-between pt-2">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => showTypes(category)}
                                        >
                                            <ArrowLeft className="size-4" />
                                            Back
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={
                                                form.processing ||
                                                isPreparingBanner
                                            }
                                        >
                                            {isPreparingBanner
                                                ? "Preparing image…"
                                                : form.processing
                                                  ? "Creating..."
                                                  : "Create event"}
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
