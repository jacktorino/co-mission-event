import {
    useMemo,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
} from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    CalendarDays,
    ChevronRight,
    Plus,
    Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    DateTimePicker,
    type AvailabilityBooking,
} from '@/components/date-time-picker';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    RegistrationQuestionBuilder,
    type RegistrationQuestion,
} from '@/components/registration-question-builder';
import { store as storeEvent } from '@/actions/App/Http/Controllers/EventController';
import { myEvents } from '@/routes';
import { prepareEventImageUpload } from '@/lib/prepare-event-image';

type TemplateFieldType =
    | 'text'
    | 'url'
    | 'textarea'
    | 'datetime-local'
    | 'select'
    | 'number';
type TemplateFieldDefinition = {
    label: string;
    type: TemplateFieldType;
    required?: boolean;
    options?: Record<string, string>;
};
type TemplateSection = {
    label: string;
    type?: 'repeater';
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
    event_type_id: number | '';
    category_id: number | '';
    custom_type: string;
    title: string;
    description: string;
    venue: string;
    starts_at: string;
    ends_at: string;
    capacity: string;
    timezone: string;
    visibility: 'public' | 'private';
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    banner: File | null;
    gallery: File[];
    template_data: Record<string, TemplateSectionValue>;
};

// Virtual "Other" type (id 0). It is not stored; the server maps it to the category's general type.
const OTHER: EventType = {
    id: 0,
    category_id: 0,
    name: 'Other',
    slug: 'other',
    template: 'general',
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
            {field.type === 'textarea' ? (
                <textarea
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    required={field.required}
                    rows={3}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                />
            ) : field.type === 'datetime-local' ? (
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
            ) : field.type === 'select' ? (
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
                            .filter(([optionValue]) => optionValue !== '')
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
}: {
    categories: Category[];
    templates: Record<string, EventTemplate>;
    availabilityBookings: AvailabilityBooking[];
}) {
    const [pick, setPick] = useState<Pick | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [q, setQ] = useState('');
    const [typeQ, setTypeQ] = useState('');
    const [failed, setFailed] = useState<Set<number>>(new Set());
    const [isPreparingBanner, setIsPreparingBanner] = useState(false);
    const [isPreparingGallery, setIsPreparingGallery] = useState(false);
    const bannerSelectionId = useRef(0);
    const gallerySelectionId = useRef(0);

    const form = useForm<EventFormData>({
        event_type_id: '',
        category_id: '',
        custom_type: '',
        title: '',
        description: '',
        venue: '',
        starts_at: '',
        ends_at: '',
        capacity: '',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        visibility: 'public',
        registration_requires_approval: false,
        registration_questions: [],
        banner: null,
        gallery: [],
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
        gallerySelectionId.current += 1;
        setIsPreparingBanner(false);
        setIsPreparingGallery(false);
        setPick(null);
        setIsDialogOpen(false);
        setTypeQ('');
        form.reset();
        form.clearErrors();
    };

    const choose = (cat: Category, t: EventType, custom = '') => {
        if (pick !== null && !isDialogOpen) {
            const isSameCategory = pick.category.id === cat.id;
            const isSameType = pick.type?.id === t.id;

            if (isSameCategory && isSameType) {
                setQ('');
                setTypeQ('');
                setIsDialogOpen(true);

                return;
            }

            if (pick.type !== null || !isSameCategory) {
                if (
                    !window.confirm(
                        'Discard your in-progress event and start a new one?',
                    )
                ) {
                    return;
                }

                discardDraft();
            }
        }

        form.setData((d) => ({
            ...d,
            event_type_id: t.id === 0 ? '' : t.id,
            category_id: cat.id,
            custom_type: t.id === 0 ? custom : '',
            template_data: {},
        }));
        setQ('');
        setTypeQ('');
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
                    'Discard your in-progress event and start a new one?',
                )
            ) {
                return;
            }

            discardDraft();
        }

        setTypeQ('');
        setPick({ category: cat, type: null });
        setIsDialogOpen(true);
    };

    const showTypes = (cat: Category) => {
        setTypeQ('');
        setPick({ category: cat, type: null });
    };

    async function selectBanner(file: File | null): Promise<void> {
        const selectionId = bannerSelectionId.current + 1;
        bannerSelectionId.current = selectionId;
        setIsPreparingBanner(file !== null);
        form.clearErrors('banner');
        form.setData('banner', null);

        if (file === null) {
            return;
        }

        try {
            const preparedBanner = await prepareEventImageUpload(file);

            if (selectionId === bannerSelectionId.current) {
                form.setData('banner', preparedBanner);
            }
        } catch (error) {
            if (selectionId === bannerSelectionId.current) {
                form.setError(
                    'banner',
                    error instanceof Error
                        ? error.message
                        : 'The banner could not be prepared for upload.',
                );
            }
        } finally {
            if (selectionId === bannerSelectionId.current) {
                setIsPreparingBanner(false);
            }
        }
    }

    async function selectGallery(files: File[]): Promise<void> {
        const selectionId = gallerySelectionId.current + 1;
        gallerySelectionId.current = selectionId;
        setIsPreparingGallery(false);
        form.clearErrors(
            'gallery',
            ...Array.from(
                { length: 10 },
                (_, index): `gallery.${number}` => `gallery.${index}`,
            ),
        );
        form.setData('gallery', []);

        if (files.length > 10) {
            form.setError('gallery', 'Choose up to 10 gallery images.');

            return;
        }

        setIsPreparingGallery(files.length > 0);

        try {
            const preparedGallery: File[] = [];

            for (const file of files) {
                const preparedImage = await prepareEventImageUpload(
                    file,
                    500_000,
                );

                if (selectionId !== gallerySelectionId.current) {
                    return;
                }

                preparedGallery.push(preparedImage);
            }

            if (selectionId === gallerySelectionId.current) {
                form.setData('gallery', preparedGallery);
            }
        } catch (error) {
            if (selectionId === gallerySelectionId.current) {
                form.setError(
                    'gallery',
                    error instanceof Error
                        ? error.message
                        : 'The gallery images could not be prepared for upload.',
                );
            }
        } finally {
            if (selectionId === gallerySelectionId.current) {
                setIsPreparingGallery(false);
            }
        }
    }

    const setTemplateSection = (
        sectionKey: string,
        value: TemplateSectionValue,
    ) => {
        form.setData('template_data', {
            ...form.data.template_data,
            [sectionKey]: value,
        });
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();

        if (isPreparingBanner || isPreparingGallery) {
            return;
        }

        const eventsTab = window.open('', '_blank');

        form.transform((d) => ({
            ...d,
            event_type_id: d.event_type_id === '' ? null : d.event_type_id,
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
        'w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring';

    return (
        <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
            <section
                className="relative isolate overflow-hidden rounded-3xl border border-emerald-300/15 px-6 py-8 text-white shadow-lg shadow-emerald-950/15 sm:px-10 sm:py-10"
                style={{
                    background:
                        'radial-gradient(ellipse 34% 125% at 78% 5%, rgba(52, 211, 153, .48), transparent 72%), linear-gradient(115deg, #022c22 0%, #064e3b 55%, #052e24 100%)',
                }}
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1/2 right-[8%] h-[200%] w-[18%] rotate-[28deg] bg-gradient-to-r from-transparent via-emerald-200/15 to-transparent blur-2xl"
                />
                <svg
                    viewBox="0 0 760 300"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 h-full w-[58%] opacity-70"
                >
                    <polygon
                        points="390,0 760,0 760,165 570,115"
                        fill="#064e3b"
                        fillOpacity=".28"
                    />
                    <polygon
                        points="500,0 760,0 760,100 650,75"
                        fill="#047857"
                        fillOpacity=".32"
                    />
                    <polygon
                        points="470,300 760,95 760,300"
                        fill="#022c22"
                        fillOpacity=".55"
                    />
                    <polygon
                        points="585,300 760,178 760,300"
                        fill="#065f46"
                        fillOpacity=".38"
                    />
                    <path
                        d="M390 0 570 115 760 165M470 300 570 115M585 300 760 178"
                        fill="none"
                        stroke="white"
                        strokeOpacity=".24"
                        strokeWidth="1.5"
                    />
                </svg>
                <div
                    aria-hidden="true"
                    className="absolute -top-24 right-1/3 -z-10 size-72 rounded-full bg-emerald-300/20 blur-3xl"
                />
                <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
                    <div className="max-w-2xl space-y-4">
                        <div className="space-y-2">
                            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                                What event will you create today?
                            </h1>
                            <p className="max-w-xl text-sm leading-relaxed text-emerald-50/75 sm:text-base">
                                Start with a category, choose the event type,
                                then make it yours with a few details.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-emerald-50/85">
                            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                                {categories.length.toLocaleString()} event{' '}
                                {categories.length === 1
                                    ? 'category'
                                    : 'categories'}
                            </span>
                            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                                {totalEventTypes.toLocaleString()} event types
                            </span>
                        </div>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="shrink-0 border-white/70 bg-white text-emerald-950 hover:bg-emerald-50"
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
                            {pick.type ? ` with ${pick.type.name}.` : '.'}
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

            <section className="mt-12 grid gap-6 rounded-2xl border bg-muted/20 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div>
                    <h2 className="text-lg font-semibold tracking-tight">
                        From idea to event page
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        A simple way to get started, with room to customize
                        everything later.
                    </p>
                    <ol className="mt-5 grid gap-4 sm:grid-cols-3">
                        {[
                            [
                                '01',
                                'Pick a category',
                                'Find a setup that fits your event.',
                            ],
                            [
                                '02',
                                'Choose a type',
                                'Start with a ready-made structure.',
                            ],
                            [
                                '03',
                                'Add your details',
                                'Set the schedule, venue, and registration.',
                            ],
                        ].map(([number, title, description]) => (
                            <li key={number} className="flex gap-3">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-semibold text-green-800 dark:bg-green-950 dark:text-green-200">
                                    {number}
                                </span>
                                <span>
                                    <span className="block text-sm font-medium">
                                        {title}
                                    </span>
                                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                                        {description}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
                <Button asChild variant="outline" className="shrink-0">
                    <Link href={myEvents.url()}>
                        Go to my events
                        <ArrowRight className="size-4" />
                    </Link>
                </Button>
            </section>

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
                                                ? 'Your own event type'
                                                : type.name
                                            : category.name}
                                    </DialogTitle>
                                    <DialogDescription className="text-white/85">
                                        {type
                                            ? `${category.name}: ${template?.label ?? 'General Event'}`
                                            : 'Choose the type of event you want to create'}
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
                                                        : 'Can’t find yours? Add your own'}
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
                                                        'custom_type',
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
                                            value={form.data.title}
                                            onChange={(e) =>
                                                form.setData(
                                                    'title',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder={`e.g. ${
                                                isOther
                                                    ? form.data.custom_type ||
                                                      'My event'
                                                    : type.name
                                            } 2027`}
                                            autoFocus={
                                                !isOther ||
                                                !!form.data.custom_type
                                            }
                                            required
                                        />
                                    </Field>

                                    <Field
                                        label="Description"
                                        error={form.errors.description}
                                    >
                                        <textarea
                                            value={form.data.description}
                                            onChange={(e) =>
                                                form.setData(
                                                    'description',
                                                    e.target.value,
                                                )
                                            }
                                            rows={3}
                                            placeholder="What is this event about?"
                                            className={textareaClass}
                                        />
                                    </Field>

                                    <Field
                                        label="Venue"
                                        error={form.errors.venue}
                                    >
                                        <Input
                                            value={form.data.venue}
                                            onChange={(e) =>
                                                form.setData(
                                                    'venue',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Where will it happen?"
                                        />
                                    </Field>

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
                                                        'starts_at',
                                                        value,
                                                    )
                                                }
                                                timezone={form.data.timezone}
                                                bookings={availabilityBookings}
                                                venueNames={[form.data.venue]}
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
                                                        'ends_at',
                                                        value,
                                                    )
                                                }
                                                timezone={form.data.timezone}
                                                bookings={availabilityBookings}
                                                venueNames={[form.data.venue]}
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
                                                    'capacity',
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
                                                        'timezone',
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
                                                        value === 'public' ||
                                                        value === 'private'
                                                    ) {
                                                        form.setData(
                                                            'visibility',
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
                                                        'registration_requires_approval',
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
                                                    'registration_questions',
                                                    questions,
                                                )
                                            }
                                            error={Object.entries(form.errors)
                                                .filter(([key]) =>
                                                    key.startsWith(
                                                        'registration_questions',
                                                    ),
                                                )
                                                .map(([, message]) => message)
                                                .join(' ')}
                                        />
                                    </section>

                                    <Field
                                        label="Event banner (optional)"
                                        error={form.errors.banner}
                                    >
                                        <Input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            disabled={isPreparingBanner}
                                            onChange={(e) => {
                                                const selectedFile =
                                                    e.target.files?.[0] ?? null;
                                                e.target.value = '';
                                                void selectBanner(selectedFile);
                                            }}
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
                                                    ? 'Preparing banner…'
                                                    : `Ready to upload: ${form.data.banner?.name}`}
                                            </p>
                                        )}
                                    </Field>

                                    <Field
                                        label="Event gallery (up to 10 images)"
                                        error={
                                            form.errors.gallery ??
                                            form.errors['gallery.0']
                                        }
                                    >
                                        <Input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            multiple
                                            disabled={isPreparingGallery}
                                            onChange={(e) => {
                                                const selectedFiles =
                                                    Array.from(
                                                        e.target.files ?? [],
                                                    );
                                                e.target.value = '';
                                                void selectGallery(
                                                    selectedFiles,
                                                );
                                            }}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            JPEG, PNG, and WebP images up to 25
                                            MB each are optimized before upload.
                                        </p>
                                        {(isPreparingGallery ||
                                            form.data.gallery.length > 0) && (
                                            <p
                                                aria-live="polite"
                                                className="text-xs text-muted-foreground"
                                            >
                                                {isPreparingGallery
                                                    ? 'Preparing gallery…'
                                                    : `${form.data.gallery.length} images ready to upload.`}
                                            </p>
                                        )}
                                    </Field>

                                    {Object.entries(
                                        template?.sections ?? {},
                                    ).map(([sectionKey, section]) => {
                                        if (section.type === 'repeater') {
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
                                                              'object' &&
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
                                                                                '',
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
                                            typeof sectionValue === 'object' &&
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
                                                                '',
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
                                                isPreparingBanner ||
                                                isPreparingGallery
                                            }
                                        >
                                            {isPreparingBanner ||
                                            isPreparingGallery
                                                ? 'Preparing images…'
                                                : form.processing
                                                  ? 'Creating...'
                                                  : 'Create event'}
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
