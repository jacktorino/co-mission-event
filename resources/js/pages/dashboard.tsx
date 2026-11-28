import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useForm } from '@inertiajs/react';
import { ArrowLeft, ChevronRight, Plus, Search } from 'lucide-react';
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
    RegistrationQuestionBuilder,
    type RegistrationQuestion,
} from '@/components/registration-question-builder';
import { store as storeEvent } from '@/actions/App/Http/Controllers/EventController';
import { myEvents } from '@/routes';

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
    field,
    value,
    error,
    onChange,
}: {
    field: TemplateFieldDefinition;
    value: string;
    error?: string;
    onChange: (value: string) => void;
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
            ) : field.type === 'select' ? (
                <select
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    required={field.required}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                >
                    <option value="">Select {field.label.toLowerCase()}</option>
                    {Object.entries(field.options ?? {}).map(
                        ([optionValue, optionLabel]) => (
                            <option key={optionValue} value={optionValue}>
                                {optionLabel}
                            </option>
                        ),
                    )}
                </select>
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
}: {
    categories: Category[];
    templates: Record<string, EventTemplate>;
}) {
    const [pick, setPick] = useState<Pick | null>(null);
    const [q, setQ] = useState('');
    const [typeQ, setTypeQ] = useState('');
    const [failed, setFailed] = useState<Set<number>>(new Set());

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

    // Modal-level search within one category
    const filteredTypes = useMemo(() => {
        if (!category) return [];
        const term = typeQ.trim().toLowerCase();
        return term
            ? category.types.filter((t) => t.name.toLowerCase().includes(term))
            : category.types;
    }, [category, typeQ]);

    const choose = (cat: Category, t: EventType, custom = '') => {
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
    };

    const openCategory = (cat: Category) => {
        setTypeQ('');
        setPick({ category: cat, type: null });
    };

    const close = () => {
        setPick(null);
        setTypeQ('');
        form.reset();
        form.clearErrors();
    };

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
        const eventsTab = window.open('', '_blank');

        form.transform((d) => ({
            ...d,
            event_type_id: d.event_type_id === '' ? null : d.event_type_id,
            custom_type: isOther ? d.custom_type.trim() : null,
        }));

        form.post(storeEvent.url(), {
            preserveScroll: true,
            onSuccess: () => {
                close();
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
        <div className="w-full px-6 py-10">
            <h1 className="text-center text-3xl font-bold tracking-tight">
                What event will you create today?
            </h1>

            <div className="relative mx-auto mt-6 max-w-xl">
                <Search className="absolute top-3.5 left-4 size-4 text-muted-foreground" />
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search weddings, concerts, workshops..."
                    className="w-full rounded-full border bg-background py-3 pr-4 pl-11 shadow-sm"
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
                <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
                    {categories.map((c) => {
                        const showImage = c.image && !failed.has(c.id);
                        return (
                            <button
                                key={c.id}
                                onClick={() => openCategory(c)}
                                aria-haspopup="dialog"
                                className="group relative aspect-[16/10] overflow-hidden rounded-2xl text-left shadow-sm transition duration-300 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 motion-safe:hover:-translate-y-1.5"
                                style={{ backgroundColor: c.color }}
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

                                {/* readability gradient */}
                                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                                {/* category colour wash on hover */}
                                <span
                                    className="absolute inset-0 opacity-0 mix-blend-multiply transition-opacity duration-300 group-hover:opacity-40 group-focus-visible:opacity-40"
                                    style={{ background: c.color }}
                                />

                                <span className="absolute inset-x-0 bottom-0 p-4">
                                    <span className="block text-base leading-tight font-bold text-white drop-shadow">
                                        {c.name}
                                    </span>
                                    <span className="block max-h-0 overflow-hidden text-xs text-white/90 opacity-0 transition-all duration-300 group-hover:mt-1 group-hover:max-h-6 group-hover:opacity-100 group-focus-visible:mt-1 group-focus-visible:max-h-6 group-focus-visible:opacity-100">
                                        {c.types.length} event types
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            <Dialog
                open={pick !== null}
                onOpenChange={(open) => !open && close()}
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
                                            <Input
                                                type="datetime-local"
                                                value={form.data.starts_at}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'starts_at',
                                                        e.target.value,
                                                    )
                                                }
                                                required
                                            />
                                        </Field>
                                        <Field
                                            label="Ends at (optional)"
                                            error={form.errors.ends_at}
                                        >
                                            <Input
                                                type="datetime-local"
                                                value={form.data.ends_at}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'ends_at',
                                                        e.target.value,
                                                    )
                                                }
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
                                            <select
                                                value={form.data.visibility}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'visibility',
                                                        e.target.value as
                                                            | 'public'
                                                            | 'private',
                                                    )
                                                }
                                                className={textareaClass}
                                            >
                                                <option value="public">
                                                    Public
                                                </option>
                                                <option value="private">
                                                    Private
                                                </option>
                                            </select>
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
                                            onChange={(e) =>
                                                form.setData(
                                                    'banner',
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                        />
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
                                            onChange={(e) =>
                                                form.setData(
                                                    'gallery',
                                                    Array.from(
                                                        e.target.files ?? [],
                                                    ),
                                                )
                                            }
                                        />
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
                                                                        field={
                                                                            field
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
                                                        field={field}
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
                                            onClick={() =>
                                                openCategory(category)
                                            }
                                        >
                                            <ArrowLeft className="size-4" />
                                            Back
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                        >
                                            {form.processing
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
