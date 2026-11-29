import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Pencil, Plus, Trash2, X } from 'lucide-react';

import {
    destroyItem as destroyModuleItem,
    index as eventModulesIndex,
    storeItem as storeModuleItem,
    updateItem as updateModuleItem,
} from '@/actions/App/Http/Controllers/EventModuleController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type ModuleField = {
    key: string;
    label: string;
    type: string;
    options?: Array<{ value: string; label: string }>;
};

type ModuleItemType = {
    key: string;
    label: string;
    fields: ModuleField[];
};

type ModuleRecord = {
    id: number;
    item_type: string;
    title: string;
    status: string;
    data: Record<string, string | null>;
    created_at: string;
};

type ModuleFormData = {
    item_type: string;
    title: string;
    status: string;
    data: Record<string, string>;
};

const statusOptions = [
    { value: 'planned', label: 'Planned' },
    { value: 'active', label: 'Active' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
];

function blankForm(itemType: ModuleItemType | undefined): ModuleFormData {
    return {
        item_type: itemType?.key ?? '',
        title: '',
        status: 'active',
        data: Object.fromEntries(
            (itemType?.fields ?? []).map((field) => [field.key, '']),
        ),
    };
}

export default function EventModuleWorkspace({
    event,
    moduleKey,
    module,
    itemTypes,
    items,
}: {
    event: { id: number; title: string };
    moduleKey: string;
    module: { label: string; description: string };
    itemTypes: ModuleItemType[];
    items: ModuleRecord[];
}) {
    const [selectedType, setSelectedType] = useState(itemTypes[0]?.key ?? '');
    const [editingItemId, setEditingItemId] = useState<number | null>(null);
    const selectedItemType = itemTypes.find(
        (itemType) => itemType.key === selectedType,
    );
    const form = useForm<ModuleFormData>(blankForm(selectedItemType));
    const visibleItems = items.filter(
        (item) => item.item_type === selectedType,
    );

    function chooseType(itemType: ModuleItemType): void {
        setSelectedType(itemType.key);
        setEditingItemId(null);
        form.setData(blankForm(itemType));
        form.clearErrors();
    }

    function editItem(item: ModuleRecord): void {
        const itemType = itemTypes.find((type) => type.key === item.item_type);

        if (itemType === undefined) {
            return;
        }

        setSelectedType(item.item_type);
        setEditingItemId(item.id);
        form.clearErrors();
        form.setData({
            item_type: item.item_type,
            title: item.title,
            status: item.status,
            data: Object.fromEntries(
                itemType.fields.map((field) => [
                    field.key,
                    item.data[field.key] ?? '',
                ]),
            ),
        });
    }

    function submit(eventTarget: FormEvent<HTMLFormElement>): void {
        eventTarget.preventDefault();

        if (editingItemId === null) {
            form.post(
                storeModuleItem.url({ event: event.id, module: moduleKey }),
                {
                    preserveScroll: true,
                    onSuccess: () => form.setData(blankForm(selectedItemType)),
                },
            );

            return;
        }

        form.patch(
            updateModuleItem.url({
                event: event.id,
                module: moduleKey,
                item: editingItemId,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingItemId(null);
                    form.setData(blankForm(selectedItemType));
                },
            },
        );
    }

    function deleteItem(item: ModuleRecord): void {
        if (!window.confirm(`Delete “${item.title}”?`)) {
            return;
        }

        router.delete(
            destroyModuleItem.url({
                event: event.id,
                module: moduleKey,
                item: item.id,
            }),
            { preserveScroll: true },
        );
    }

    return (
        <>
            <Head title={`${module.label} · ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
                <header className="space-y-3">
                    <Link
                        href={eventModulesIndex.url(event.id)}
                        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        All special modules
                    </Link>
                    <div>
                        <p className="text-sm font-medium text-primary">
                            {event.title}
                        </p>
                        <h1 className="text-3xl font-bold tracking-tight">
                            {module.label}
                        </h1>
                        <p className="mt-1 max-w-2xl text-muted-foreground">
                            {module.description}
                        </p>
                    </div>
                </header>

                <nav
                    aria-label={`${module.label} record types`}
                    className="flex gap-2 overflow-x-auto border-b pb-3"
                >
                    {itemTypes.map((itemType) => (
                        <Button
                            key={itemType.key}
                            type="button"
                            size="sm"
                            variant={
                                selectedType === itemType.key
                                    ? 'default'
                                    : 'outline'
                            }
                            onClick={() => chooseType(itemType)}
                        >
                            {itemType.label}
                        </Button>
                    ))}
                </nav>

                <div className="grid items-start gap-8 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
                    <form
                        onSubmit={submit}
                        className="grid gap-4 rounded-xl border p-5"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="font-semibold">
                                    {editingItemId === null
                                        ? `Add ${selectedItemType?.label ?? 'record'}`
                                        : 'Edit record'}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Records are private to this event’s
                                    organizers.
                                </p>
                            </div>
                            {editingItemId !== null && (
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    aria-label="Cancel editing"
                                    onClick={() => {
                                        setEditingItemId(null);
                                        form.setData(
                                            blankForm(selectedItemType),
                                        );
                                        form.clearErrors();
                                    }}
                                >
                                    <X className="size-4" />
                                </Button>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="module-record-title">
                                Record name
                            </Label>
                            <Input
                                id="module-record-title"
                                value={form.data.title}
                                maxLength={255}
                                required
                                onChange={(change) =>
                                    form.setData('title', change.target.value)
                                }
                            />
                            {form.errors.title && (
                                <p className="text-sm text-destructive">
                                    {form.errors.title}
                                </p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="module-record-status">Status</Label>
                            <Select
                                value={form.data.status}
                                onValueChange={(value) =>
                                    form.setData('status', value)
                                }
                            >
                                <SelectTrigger
                                    id="module-record-status"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {statusOptions.map((status) => (
                                        <SelectItem
                                            key={status.value}
                                            value={status.value}
                                        >
                                            {status.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {selectedItemType?.fields.map((field) => (
                            <div key={field.key} className="grid gap-2">
                                <Label htmlFor={`module-field-${field.key}`}>
                                    {field.label}
                                </Label>
                                {field.type === 'textarea' ? (
                                    <textarea
                                        id={`module-field-${field.key}`}
                                        value={form.data.data[field.key] ?? ''}
                                        maxLength={2000}
                                        rows={3}
                                        onChange={(change) =>
                                            form.setData('data', {
                                                ...form.data.data,
                                                [field.key]:
                                                    change.target.value,
                                            })
                                        }
                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                    />
                                ) : field.type === 'select' ? (
                                    <Select
                                        value={form.data.data[field.key] ?? ''}
                                        onValueChange={(value) =>
                                            form.setData('data', {
                                                ...form.data.data,
                                                [field.key]: value,
                                            })
                                        }
                                    >
                                        <SelectTrigger
                                            id={`module-field-${field.key}`}
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Select…" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {field.options
                                                ?.filter(
                                                    (option) =>
                                                        option.value !== '',
                                                )
                                                .map((option) => (
                                                    <SelectItem
                                                        key={option.value}
                                                        value={option.value}
                                                    >
                                                        {option.label}
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <Input
                                        id={`module-field-${field.key}`}
                                        type={field.type}
                                        value={form.data.data[field.key] ?? ''}
                                        maxLength={2000}
                                        onChange={(change) =>
                                            form.setData('data', {
                                                ...form.data.data,
                                                [field.key]:
                                                    change.target.value,
                                            })
                                        }
                                    />
                                )}
                                {form.errors[`data.${field.key}`] && (
                                    <p className="text-sm text-destructive">
                                        {form.errors[`data.${field.key}`]}
                                    </p>
                                )}
                            </div>
                        ))}

                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? (
                                'Saving…'
                            ) : editingItemId === null ? (
                                <>
                                    <Plus className="size-4" /> Add record
                                </>
                            ) : (
                                'Save changes'
                            )}
                        </Button>
                    </form>

                    <section className="space-y-4">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <h2 className="font-semibold">
                                    {selectedItemType?.label ?? 'Records'}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    {visibleItems.length} record
                                    {visibleItems.length === 1 ? '' : 's'}
                                    {items.length >= 250
                                        ? ' · showing the latest 250'
                                        : ''}
                                </p>
                            </div>
                        </div>

                        {visibleItems.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center">
                                <p className="font-medium">No records yet</p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Add the first record for this module.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {visibleItems.map((item) => (
                                    <article
                                        key={item.id}
                                        className="rounded-xl border p-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <h3 className="font-medium">
                                                    {item.title}
                                                </h3>
                                                <p className="text-xs text-muted-foreground">
                                                    <span className="capitalize">
                                                        {item.status}
                                                    </span>{' '}
                                                    ·{' '}
                                                    {new Intl.DateTimeFormat(
                                                        undefined,
                                                        { dateStyle: 'medium' },
                                                    ).format(
                                                        new Date(
                                                            item.created_at,
                                                        ),
                                                    )}
                                                </p>
                                            </div>
                                            <div className="flex gap-1">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        editItem(item)
                                                    }
                                                >
                                                    <Pencil className="size-4" />
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive hover:text-destructive"
                                                    onClick={() =>
                                                        deleteItem(item)
                                                    }
                                                >
                                                    <Trash2 className="size-4" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </div>
                                        {Object.entries(item.data).filter(
                                            ([, value]) =>
                                                value !== null && value !== '',
                                        ).length > 0 && (
                                            <dl className="mt-4 grid gap-3 border-t pt-3 sm:grid-cols-2">
                                                {Object.entries(item.data)
                                                    .filter(
                                                        ([, value]) =>
                                                            value !== null &&
                                                            value !== '',
                                                    )
                                                    .map(([key, value]) => {
                                                        const field =
                                                            selectedItemType?.fields.find(
                                                                (itemField) =>
                                                                    itemField.key ===
                                                                    key,
                                                            );

                                                        return (
                                                            <div
                                                                key={key}
                                                                className="min-w-0"
                                                            >
                                                                <dt className="text-xs text-muted-foreground">
                                                                    {field?.label ??
                                                                        key}
                                                                </dt>
                                                                <dd className="text-sm break-words">
                                                                    {value}
                                                                </dd>
                                                            </div>
                                                        );
                                                    })}
                                            </dl>
                                        )}
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </>
    );
}
