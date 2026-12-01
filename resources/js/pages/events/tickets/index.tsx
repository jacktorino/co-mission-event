import {
    type FormEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import {
    Head,
    Link,
    router,
    useForm,
    useHttp,
    usePoll,
} from '@inertiajs/react';
import { Eye, Loader2, MoreHorizontal, ReceiptText } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    approvePayment,
    proof as paymentProof,
    refund as refundOrder,
    rejectPayment,
    update as updateTicketing,
    uploadPaymentQr,
} from '@/actions/App/Http/Controllers/TicketingController';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileDropzone } from '@/components/file-dropzone';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    DateTimePicker,
    type AvailabilityBooking,
} from '@/components/date-time-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type TicketDraft = {
    id?: number;
    name: string;
    category: 'standard' | 'early_bird' | 'vip';
    description: string;
    price: string;
    quantity_limit: string;
    sales_starts_at: string;
    sales_ends_at: string;
    is_active: boolean;
};

type PromotionDraft = {
    id?: number;
    code: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: string;
    usage_limit: string;
    starts_at: string;
    ends_at: string;
    is_active: boolean;
};

type TicketingFormData = {
    tickets: TicketDraft[];
    deleted_ticket_type_ids: number[];
    promotions: PromotionDraft[];
    deleted_promotion_ids: number[];
    payment_instructions: string;
    gcash_payment_instructions: string;
    maya_payment_instructions: string;
    remove_gcash_payment_qr: boolean;
    remove_maya_payment_qr: boolean;
};

type PaymentQrProvider = 'gcash' | 'maya';

type PaymentQrUploadForm = {
    qr: string | null;
};

type PaymentQrUploadResponse = {
    provider: PaymentQrProvider;
    path: string;
    url: string;
};

type TicketOrderRecord = {
    id: number;
    order_number: string;
    ticket_name: string;
    ticket_category: string;
    price_cents: number;
    discount_cents: number;
    total_cents: number;
    currency: string;
    promo_code: string | null;
    status: string;
    created_at: string | null;
    attendee: {
        name: string;
        email: string;
        registration_status: string;
    };
    payment: {
        method: string;
        reference_number: string | null;
        status: string;
        review_note: string | null;
        reviewed_at: string | null;
        refund_reference: string | null;
        refunded_at: string | null;
        proof_mime: string;
        proof_url: string;
    } | null;
    transactions: Array<{
        kind: string;
        status: string;
        amount_cents: number;
        reference: string | null;
        note: string | null;
        created_at: string | null;
        actor_name: string;
    }>;
};

type Pagination = {
    data: TicketOrderRecord[];
    links: Array<{ url: string | null; label: string; active: boolean }>;
};

type TicketTypeRecord = Omit<
    TicketDraft,
    'sales_starts_at' | 'sales_ends_at' | 'quantity_limit'
> & {
    id: number;
    price_cents: number;
    reserved_count: number;
    orders_count: number;
    quantity_limit: number | null;
    sales_starts_at: string | null;
    sales_ends_at: string | null;
};

type PromotionRecord = Omit<
    PromotionDraft,
    'starts_at' | 'ends_at' | 'usage_limit'
> & {
    id: number;
    usage_limit: number | null;
    starts_at: string | null;
    ends_at: string | null;
};

function formatPrice(amountCents: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(amountCents / 100);
}

function formatDate(value: string | null): string {
    if (value === null) {
        return '—';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
    }).format(new Date(value));
}

function emptyTicket(): TicketDraft {
    return {
        name: '',
        category: 'standard',
        description: '',
        price: '0.00',
        quantity_limit: '',
        sales_starts_at: '',
        sales_ends_at: '',
        is_active: true,
    };
}

function emptyPromotion(): PromotionDraft {
    return {
        code: '',
        discount_type: 'percentage',
        discount_value: '10',
        usage_limit: '',
        starts_at: '',
        ends_at: '',
        is_active: true,
    };
}

function PaymentQrUploader({
    eventId,
    provider,
    label,
    onUploaded,
}: {
    eventId: number;
    provider: PaymentQrProvider;
    label: string;
    onUploaded: (provider: PaymentQrProvider, url: string) => void;
}) {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const onUploadedRef = useRef(onUploaded);
    const upload = useHttp<PaymentQrUploadForm, PaymentQrUploadResponse>({
        qr: null,
    });
    const uploadPostRef = useRef(upload.post);

    useEffect(() => {
        onUploadedRef.current = onUploaded;
    }, [onUploaded]);

    useEffect(() => {
        uploadPostRef.current = upload.post;
    }, [upload.post]);

    useEffect(() => {
        if (upload.data.qr === null) {
            return;
        }

        let cancelled = false;
        setUploadError(null);

        void uploadPostRef.current(
            uploadPaymentQr.url({ event: eventId, provider }),
            {
                onSuccess: (response) => {
                    if (cancelled) {
                        return;
                    }

                    onUploadedRef.current(provider, response.url);
                    setSelectedFile(null);
                    upload.setData('qr', null);
                },
                onError: (errors) => {
                    if (!cancelled) {
                        const firstError = Object.values(errors)[0];

                        setUploadError(
                            typeof firstError === 'string'
                                ? firstError
                                : `The ${label} QR code could not be uploaded.`,
                        );
                    }
                },
            },
        );

        return () => {
            cancelled = true;
        };
    }, [eventId, label, provider, upload.data.qr]);

    return (
        <>
            <FileDropzone
                id={`${provider}-payment-qr`}
                accept="image/jpeg,image/png,image/webp"
                fileName={selectedFile?.name}
                onFileChange={(file) => {
                    setUploadError(null);
                    setSelectedFile(file);

                    if (file === null) {
                        upload.setData('qr', null);

                        return;
                    }

                    const reader = new FileReader();

                    reader.onload = () => {
                        if (typeof reader.result === 'string') {
                            upload.setData('qr', reader.result);
                        }
                    };

                    reader.onerror = () => {
                        setUploadError(
                            'The ' + label + ' QR code could not be read.',
                        );
                        upload.setData('qr', null);
                    };

                    reader.readAsDataURL(file);
                }}
                description="JPG, PNG, or WebP up to 3 MB"
            />
            {upload.processing && (
                <p className="text-sm text-muted-foreground">
                    Uploading {label} QR code...
                </p>
            )}
            {uploadError && (
                <p className="text-sm text-destructive">{uploadError}</p>
            )}
        </>
    );
}

export type TicketingSection = 'tickets' | 'payments';

export function EventTickets({
    event,
    ticketTypes,
    promotions,
    availabilityBookings,
    orders,
    orderCounts,
    section = 'tickets',
}: {
    event: {
        id: number;
        title: string;
        timezone: string;
        venue_ids: number[];
        venue_names: string[];
        payment_instructions: string | null;
        gcash_payment_instructions: string | null;
        maya_payment_instructions: string | null;
        gcash_qr_url: string | null;
        maya_qr_url: string | null;
    };
    ticketTypes: TicketTypeRecord[];
    promotions: PromotionRecord[];
    availabilityBookings: AvailabilityBooking[];
    orders: Pagination;
    orderCounts: Record<string, number>;
    section?: TicketingSection;
}) {
    const isPaymentPage = section === 'payments';
    usePoll(5000, {
        only: ['orders', 'orderCounts', 'ticketTypes', 'availabilityBookings'],
    });

    const form = useForm<TicketingFormData>({
        tickets: ticketTypes.map(
            ({
                price_cents: _price_cents,
                reserved_count: _reserved_count,
                orders_count: _orders_count,
                ...ticket
            }) => ({
                ...ticket,
                description: ticket.description ?? '',
                price: ticket.price,
                quantity_limit: ticket.quantity_limit?.toString() ?? '',
                sales_starts_at: ticket.sales_starts_at ?? '',
                sales_ends_at: ticket.sales_ends_at ?? '',
            }),
        ),
        deleted_ticket_type_ids: [],
        promotions: promotions.map((promotion) => ({
            ...promotion,
            discount_value: promotion.discount_value,
            usage_limit: promotion.usage_limit?.toString() ?? '',
            starts_at: promotion.starts_at ?? '',
            ends_at: promotion.ends_at ?? '',
        })),
        deleted_promotion_ids: [],
        payment_instructions: event.payment_instructions ?? '',
        gcash_payment_instructions:
            event.gcash_payment_instructions ??
            event.payment_instructions ??
            '',
        maya_payment_instructions:
            event.maya_payment_instructions ?? event.payment_instructions ?? '',
        remove_gcash_payment_qr: false,
        remove_maya_payment_qr: false,
    });
    const [paymentQrUrls, setPaymentQrUrls] = useState({
        gcash: event.gcash_qr_url,
        maya: event.maya_qr_url,
    });
    const updatePaymentQrUrl = useCallback(
        (provider: PaymentQrProvider, url: string): void => {
            setPaymentQrUrls((current) => ({ ...current, [provider]: url }));
        },
        [],
    );
    const [refundDetails, setRefundDetails] = useState<
        Record<number, { reference: string; note: string }>
    >({});
    const [transactionOrderId, setTransactionOrderId] = useState<number | null>(
        null,
    );
    const [refundDialogOrderId, setRefundDialogOrderId] = useState<
        number | null
    >(null);
    const [processingPaymentAction, setProcessingPaymentAction] = useState<
        'approve' | 'reject' | null
    >(null);
    const [viewingProof, setViewingProof] = useState<{
        orderId: number;
        attendeeName: string;
        orderNumber: string;
        mimeType: string;
        url: string;
        canReview: boolean;
    } | null>(null);
    const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
    const [proofPreviewError, setProofPreviewError] = useState<string | null>(
        null,
    );

    useEffect(() => {
        if (!viewingProof) {
            setProofPreviewUrl(null);
            setProofPreviewError(null);

            return;
        }

        const proofUrl = viewingProof.url;
        let objectUrl: string | null = null;
        const controller = new AbortController();

        async function loadProof(): Promise<void> {
            try {
                const response = await fetch(proofUrl, {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`The server returned ${response.status}.`);
                }

                const payload: { mime_type: string; contents: string } =
                    await response.json();
                if (
                    !payload.mime_type.startsWith('image/') &&
                    payload.mime_type !== 'application/pdf'
                ) {
                    throw new Error(
                        'The uploaded file type cannot be previewed.',
                    );
                }

                const binaryContents = window.atob(payload.contents);
                const proofBytes = Uint8Array.from(
                    binaryContents,
                    (character) => character.charCodeAt(0),
                );
                const proofBlob = new Blob([proofBytes], {
                    type: payload.mime_type,
                });
                objectUrl = URL.createObjectURL(proofBlob);
                setProofPreviewUrl(objectUrl);
            } catch (error) {
                if (!controller.signal.aborted) {
                    setProofPreviewError(
                        error instanceof Error
                            ? error.message
                            : 'The payment proof could not be loaded.',
                    );
                }
            }
        }

        void loadProof();

        return () => {
            controller.abort();
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [viewingProof]);

    const submit = (submission: FormEvent) => {
        submission.preventDefault();
        form.post(updateTicketing.url(event.id));
    };

    function updateTicket<K extends keyof TicketDraft>(
        index: number,
        field: K,
        value: TicketDraft[K],
    ) {
        form.setData((current) => ({
            ...current,
            tickets: current.tickets.map((ticket, ticketIndex) =>
                ticketIndex === index ? { ...ticket, [field]: value } : ticket,
            ),
        }));
    }

    function removeTicket(index: number) {
        const ticket = form.data.tickets[index];

        form.setData((current) => ({
            ...current,
            tickets: current.tickets.filter(
                (_, ticketIndex) => ticketIndex !== index,
            ),
            deleted_ticket_type_ids:
                ticket?.id === undefined
                    ? current.deleted_ticket_type_ids
                    : [...current.deleted_ticket_type_ids, ticket.id],
        }));
    }

    function updatePromotion<K extends keyof PromotionDraft>(
        index: number,
        field: K,
        value: PromotionDraft[K],
    ) {
        form.setData((current) => ({
            ...current,
            promotions: current.promotions.map((promotion, promotionIndex) =>
                promotionIndex === index
                    ? { ...promotion, [field]: value }
                    : promotion,
            ),
        }));
    }

    function removePromotion(index: number) {
        const promotion = form.data.promotions[index];

        form.setData((current) => ({
            ...current,
            promotions: current.promotions.filter(
                (_, promotionIndex) => promotionIndex !== index,
            ),
            deleted_promotion_ids:
                promotion?.id === undefined
                    ? current.deleted_promotion_ids
                    : [...current.deleted_promotion_ids, promotion.id],
        }));
    }

    function postOrderAction(url: string) {
        router.post(url, {}, { preserveScroll: true });
    }

    const transactionOrder = orders.data.find(
        (order) => order.id === transactionOrderId,
    );
    const refundDialogOrder = orders.data.find(
        (order) => order.id === refundDialogOrderId,
    );

    return (
        <>
            <Head
                title={`${isPaymentPage ? 'Verify Payments' : 'Create a Ticket'} - ${event.title}`}
            />
            <main
                className={`mx-auto w-full ${isPaymentPage ? 'max-w-[1500px]' : 'max-w-6xl'} space-y-8 px-4 py-8 sm:px-6 lg:px-10`}
            >
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                {isPaymentPage
                                    ? 'Verify Payments'
                                    : 'Create a Ticket'}
                            </h1>
                            {isPaymentPage && (
                                <p className="mt-1 text-muted-foreground">
                                    {event.title} · PHP · Manual payment
                                    verification
                                </p>
                            )}
                        </div>
                    </div>
                    {isPaymentPage && (
                        <div className="flex flex-wrap gap-2 text-sm">
                            <span className="rounded-full border px-3 py-1">
                                Awaiting payment:{' '}
                                {orderCounts.pending_payment ?? 0}
                            </span>
                            <span className="rounded-full border px-3 py-1">
                                Paid: {orderCounts.paid ?? 0}
                            </span>
                            <span className="rounded-full border px-3 py-1">
                                Refunded: {orderCounts.refunded ?? 0}
                            </span>
                        </div>
                    )}
                </header>

                <form onSubmit={submit} className="space-y-6">
                    {!isPaymentPage && (
                        <>
                            <section
                                id="ticket-categories"
                                className="space-y-5 rounded-xl border p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-semibold">
                                            Ticket categories
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            Set PHP prices, inventory limits,
                                            and sales periods. Each registration
                                            orders one ticket.
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            form.setData('tickets', [
                                                ...form.data.tickets,
                                                emptyTicket(),
                                            ])
                                        }
                                        disabled={
                                            form.data.tickets.length >= 20
                                        }
                                    >
                                        Add ticket type
                                    </Button>
                                </div>
                                {form.errors.tickets && (
                                    <p className="text-sm text-destructive">
                                        {form.errors.tickets}
                                    </p>
                                )}
                                {form.data.tickets.map((ticket, index) => (
                                    <fieldset
                                        key={ticket.id ?? `new-ticket-${index}`}
                                        className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
                                    >
                                        <legend className="px-2 text-sm font-medium">
                                            {ticket.name ||
                                                `Ticket ${index + 1}`}
                                        </legend>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`ticket-name-${index}`}
                                            >
                                                Name
                                            </Label>
                                            <Input
                                                id={`ticket-name-${index}`}
                                                value={ticket.name}
                                                onChange={(change) =>
                                                    updateTicket(
                                                        index,
                                                        'name',
                                                        change.target.value,
                                                    )
                                                }
                                                maxLength={100}
                                                required
                                            />
                                            {form.errors[
                                                `tickets.${index}.name`
                                            ] && (
                                                <p className="text-sm text-destructive">
                                                    {
                                                        form.errors[
                                                            `tickets.${index}.name`
                                                        ]
                                                    }
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`ticket-category-${index}`}
                                            >
                                                Category
                                            </Label>
                                            <Select
                                                value={ticket.category}
                                                onValueChange={(value) => {
                                                    if (
                                                        value === 'standard' ||
                                                        value ===
                                                            'early_bird' ||
                                                        value === 'vip'
                                                    ) {
                                                        updateTicket(
                                                            index,
                                                            'category',
                                                            value,
                                                        );
                                                    }
                                                }}
                                            >
                                                <SelectTrigger
                                                    id={`ticket-category-${index}`}
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="standard">
                                                        Standard
                                                    </SelectItem>
                                                    <SelectItem value="early_bird">
                                                        Early bird
                                                    </SelectItem>
                                                    <SelectItem value="vip">
                                                        VIP
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`ticket-price-${index}`}
                                            >
                                                Price (PHP)
                                            </Label>
                                            <Input
                                                id={`ticket-price-${index}`}
                                                type="number"
                                                min="0"
                                                max="999999.99"
                                                step="0.01"
                                                value={ticket.price}
                                                onChange={(change) =>
                                                    updateTicket(
                                                        index,
                                                        'price',
                                                        change.target.value,
                                                    )
                                                }
                                                required
                                            />
                                            {form.errors[
                                                `tickets.${index}.price`
                                            ] && (
                                                <p className="text-sm text-destructive">
                                                    {
                                                        form.errors[
                                                            `tickets.${index}.price`
                                                        ]
                                                    }
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`ticket-quantity-${index}`}
                                            >
                                                Ticket limit
                                            </Label>
                                            <Input
                                                id={`ticket-quantity-${index}`}
                                                type="number"
                                                min="1"
                                                value={ticket.quantity_limit}
                                                onChange={(change) =>
                                                    updateTicket(
                                                        index,
                                                        'quantity_limit',
                                                        change.target.value,
                                                    )
                                                }
                                                placeholder="Unlimited"
                                            />
                                            {ticket.id !== undefined && (
                                                <p className="text-xs text-muted-foreground">
                                                    {ticketTypes.find(
                                                        (record) =>
                                                            record.id ===
                                                            ticket.id,
                                                    )?.reserved_count ?? 0}{' '}
                                                    pending or paid
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2 sm:col-span-2">
                                            <Label
                                                htmlFor={`ticket-description-${index}`}
                                            >
                                                Description
                                            </Label>
                                            <Input
                                                id={`ticket-description-${index}`}
                                                value={ticket.description}
                                                onChange={(change) =>
                                                    updateTicket(
                                                        index,
                                                        'description',
                                                        change.target.value,
                                                    )
                                                }
                                                maxLength={255}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`ticket-start-${index}`}
                                            >
                                                Sales start ({event.timezone})
                                            </Label>
                                            <DateTimePicker
                                                id={`ticket-start-${index}`}
                                                value={ticket.sales_starts_at}
                                                onChange={(value) =>
                                                    updateTicket(
                                                        index,
                                                        'sales_starts_at',
                                                        value,
                                                    )
                                                }
                                                timezone={event.timezone}
                                                bookings={availabilityBookings}
                                                venueIds={event.venue_ids}
                                                venueNames={event.venue_names}
                                                clearable
                                            />
                                            {form.errors[
                                                `tickets.${index}.sales_starts_at`
                                            ] && (
                                                <p className="text-sm text-destructive">
                                                    {
                                                        form.errors[
                                                            `tickets.${index}.sales_starts_at`
                                                        ]
                                                    }
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor={`ticket-end-${index}`}
                                            >
                                                Sales end ({event.timezone})
                                            </Label>
                                            <DateTimePicker
                                                id={`ticket-end-${index}`}
                                                value={ticket.sales_ends_at}
                                                onChange={(value) =>
                                                    updateTicket(
                                                        index,
                                                        'sales_ends_at',
                                                        value,
                                                    )
                                                }
                                                timezone={event.timezone}
                                                bookings={availabilityBookings}
                                                venueIds={event.venue_ids}
                                                venueNames={event.venue_names}
                                                clearable
                                            />
                                            {form.errors[
                                                `tickets.${index}.sales_ends_at`
                                            ] && (
                                                <p className="text-sm text-destructive">
                                                    {
                                                        form.errors[
                                                            `tickets.${index}.sales_ends_at`
                                                        ]
                                                    }
                                                </p>
                                            )}
                                        </div>
                                        <label className="flex items-center gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={ticket.is_active}
                                                onChange={(change) =>
                                                    updateTicket(
                                                        index,
                                                        'is_active',
                                                        change.target.checked,
                                                    )
                                                }
                                            />
                                            Available for sale
                                        </label>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            className="justify-self-start text-destructive"
                                            onClick={() => removeTicket(index)}
                                            disabled={
                                                ticket.id !== undefined &&
                                                (ticketTypes.find(
                                                    (record) =>
                                                        record.id === ticket.id,
                                                )?.orders_count ?? 0) > 0
                                            }
                                            title="Tickets with order history cannot be deleted; deactivate them instead."
                                        >
                                            Remove ticket type
                                        </Button>
                                    </fieldset>
                                ))}
                            </section>

                            <section
                                id="promo-codes"
                                className="space-y-5 rounded-xl border p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-semibold">
                                            Promo codes
                                        </h2>
                                        <p className="text-sm text-muted-foreground">
                                            Configure percentage or fixed PHP
                                            discounts, usage limits, and active
                                            dates.
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                            form.setData('promotions', [
                                                ...form.data.promotions,
                                                emptyPromotion(),
                                            ])
                                        }
                                        disabled={
                                            form.data.promotions.length >= 20
                                        }
                                    >
                                        Add promo code
                                    </Button>
                                </div>
                                {form.errors.promotions && (
                                    <p className="text-sm text-destructive">
                                        {form.errors.promotions}
                                    </p>
                                )}
                                {form.data.promotions.map(
                                    (promotion, index) => (
                                        <fieldset
                                            key={
                                                promotion.id ??
                                                `new-promo-${index}`
                                            }
                                            className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
                                        >
                                            <legend className="px-2 text-sm font-medium">
                                                {promotion.code ||
                                                    `Promo ${index + 1}`}
                                            </legend>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`promo-code-${index}`}
                                                >
                                                    Code
                                                </Label>
                                                <Input
                                                    id={`promo-code-${index}`}
                                                    value={promotion.code}
                                                    onChange={(change) =>
                                                        updatePromotion(
                                                            index,
                                                            'code',
                                                            change.target.value.toUpperCase(),
                                                        )
                                                    }
                                                    maxLength={32}
                                                    pattern="[A-Za-z0-9_-]+"
                                                    required
                                                />
                                                {form.errors[
                                                    `promotions.${index}.code`
                                                ] && (
                                                    <p className="text-sm text-destructive">
                                                        {
                                                            form.errors[
                                                                `promotions.${index}.code`
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`promo-type-${index}`}
                                                >
                                                    Discount type
                                                </Label>
                                                <Select
                                                    value={
                                                        promotion.discount_type
                                                    }
                                                    onValueChange={(value) => {
                                                        if (
                                                            value ===
                                                                'percentage' ||
                                                            value === 'fixed'
                                                        ) {
                                                            updatePromotion(
                                                                index,
                                                                'discount_type',
                                                                value,
                                                            );
                                                        }
                                                    }}
                                                >
                                                    <SelectTrigger
                                                        id={`promo-type-${index}`}
                                                        className="w-full"
                                                    >
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="percentage">
                                                            Percentage
                                                        </SelectItem>
                                                        <SelectItem value="fixed">
                                                            Fixed amount (PHP)
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`promo-value-${index}`}
                                                >
                                                    {promotion.discount_type ===
                                                    'fixed'
                                                        ? 'Amount (PHP)'
                                                        : 'Percent off'}
                                                </Label>
                                                <Input
                                                    id={`promo-value-${index}`}
                                                    type="number"
                                                    min={
                                                        promotion.discount_type ===
                                                        'fixed'
                                                            ? '0.01'
                                                            : '1'
                                                    }
                                                    max={
                                                        promotion.discount_type ===
                                                        'percentage'
                                                            ? '100'
                                                            : '999999.99'
                                                    }
                                                    step={
                                                        promotion.discount_type ===
                                                        'fixed'
                                                            ? '0.01'
                                                            : '1'
                                                    }
                                                    value={
                                                        promotion.discount_value
                                                    }
                                                    onChange={(change) =>
                                                        updatePromotion(
                                                            index,
                                                            'discount_value',
                                                            change.target.value,
                                                        )
                                                    }
                                                    required
                                                />
                                                {form.errors[
                                                    `promotions.${index}.discount_value`
                                                ] && (
                                                    <p className="text-sm text-destructive">
                                                        {
                                                            form.errors[
                                                                `promotions.${index}.discount_value`
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`promo-limit-${index}`}
                                                >
                                                    Usage limit
                                                </Label>
                                                <Input
                                                    id={`promo-limit-${index}`}
                                                    type="number"
                                                    min="1"
                                                    value={
                                                        promotion.usage_limit
                                                    }
                                                    onChange={(change) =>
                                                        updatePromotion(
                                                            index,
                                                            'usage_limit',
                                                            change.target.value,
                                                        )
                                                    }
                                                    placeholder="Unlimited"
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`promo-start-${index}`}
                                                >
                                                    Starts ({event.timezone})
                                                </Label>
                                                <DateTimePicker
                                                    id={`promo-start-${index}`}
                                                    value={promotion.starts_at}
                                                    onChange={(value) =>
                                                        updatePromotion(
                                                            index,
                                                            'starts_at',
                                                            value,
                                                        )
                                                    }
                                                    timezone={event.timezone}
                                                    bookings={
                                                        availabilityBookings
                                                    }
                                                    venueIds={event.venue_ids}
                                                    venueNames={
                                                        event.venue_names
                                                    }
                                                    clearable
                                                />
                                                {form.errors[
                                                    `promotions.${index}.starts_at`
                                                ] && (
                                                    <p className="text-sm text-destructive">
                                                        {
                                                            form.errors[
                                                                `promotions.${index}.starts_at`
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor={`promo-end-${index}`}
                                                >
                                                    Ends ({event.timezone})
                                                </Label>
                                                <DateTimePicker
                                                    id={`promo-end-${index}`}
                                                    value={promotion.ends_at}
                                                    onChange={(value) =>
                                                        updatePromotion(
                                                            index,
                                                            'ends_at',
                                                            value,
                                                        )
                                                    }
                                                    timezone={event.timezone}
                                                    bookings={
                                                        availabilityBookings
                                                    }
                                                    venueIds={event.venue_ids}
                                                    venueNames={
                                                        event.venue_names
                                                    }
                                                    clearable
                                                />
                                                {form.errors[
                                                    `promotions.${index}.ends_at`
                                                ] && (
                                                    <p className="text-sm text-destructive">
                                                        {
                                                            form.errors[
                                                                `promotions.${index}.ends_at`
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                            </div>
                                            <label className="flex items-center gap-2 text-sm">
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        promotion.is_active
                                                    }
                                                    onChange={(change) =>
                                                        updatePromotion(
                                                            index,
                                                            'is_active',
                                                            change.target
                                                                .checked,
                                                        )
                                                    }
                                                />
                                                Active
                                            </label>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="justify-self-start text-destructive"
                                                onClick={() =>
                                                    removePromotion(index)
                                                }
                                            >
                                                Remove promo code
                                            </Button>
                                        </fieldset>
                                    ),
                                )}
                            </section>
                        </>
                    )}

                    {!isPaymentPage && (
                        <>
                            <section
                                id="payment-methods"
                                className="space-y-5 rounded-xl border p-5"
                            >
                                <div>
                                    <h2 className="text-xl font-semibold">
                                        GCash and PayMaya payment methods
                                    </h2>
                                    <p className="text-sm text-muted-foreground">
                                        Add separate QR codes for each wallet.
                                        Attendees choose a payment method at
                                        checkout and see its matching QR code.
                                    </p>
                                </div>
                                {(
                                    [
                                        [
                                            'gcash',
                                            'GCash',
                                            'gcash_payment_instructions',
                                            'remove_gcash_payment_qr',
                                            paymentQrUrls.gcash,
                                        ],
                                        [
                                            'maya',
                                            'PayMaya',
                                            'maya_payment_instructions',
                                            'remove_maya_payment_qr',
                                            paymentQrUrls.maya,
                                        ],
                                    ] as const
                                ).map(
                                    ([
                                        slug,
                                        label,
                                        instructionKey,
                                        removeKey,
                                        qrUrl,
                                    ]) => (
                                        <div
                                            key={slug}
                                            className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2"
                                        >
                                            <div className="space-y-2">
                                                <Label
                                                    htmlFor={`${slug}-payment-instructions`}
                                                >
                                                    {label} payment instructions
                                                </Label>
                                                <textarea
                                                    id={`${slug}-payment-instructions`}
                                                    value={
                                                        form.data[
                                                            instructionKey
                                                        ]
                                                    }
                                                    onChange={(change) =>
                                                        form.setData(
                                                            instructionKey,
                                                            change.target.value,
                                                        )
                                                    }
                                                    maxLength={2000}
                                                    rows={4}
                                                    className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                                                    placeholder={`${label} account name, number, or transfer instructions`}
                                                />
                                                {form.errors[
                                                    instructionKey
                                                ] && (
                                                    <p className="text-sm text-destructive">
                                                        {
                                                            form.errors[
                                                                instructionKey
                                                            ]
                                                        }
                                                    </p>
                                                )}
                                                <Label
                                                    htmlFor={`${slug}-payment-qr`}
                                                >
                                                    {label} QR code (JPG, PNG,
                                                    WebP; up to 3 MB)
                                                </Label>
                                                <PaymentQrUploader
                                                    eventId={event.id}
                                                    provider={slug}
                                                    label={label}
                                                    onUploaded={
                                                        updatePaymentQrUrl
                                                    }
                                                />
                                                {qrUrl && (
                                                    <label className="flex items-center gap-2 text-sm">
                                                        <input
                                                            type="checkbox"
                                                            checked={
                                                                form.data[
                                                                    removeKey
                                                                ]
                                                            }
                                                            onChange={(
                                                                change,
                                                            ) =>
                                                                form.setData(
                                                                    removeKey,
                                                                    change
                                                                        .target
                                                                        .checked,
                                                                )
                                                            }
                                                        />
                                                        Remove {label} QR code
                                                    </label>
                                                )}
                                            </div>
                                            {qrUrl && !form.data[removeKey] && (
                                                <img
                                                    src={qrUrl}
                                                    alt={`${label} payment QR code`}
                                                    className="max-h-48 w-fit rounded-lg border bg-white p-2"
                                                />
                                            )}
                                        </div>
                                    ),
                                )}
                            </section>

                            <div className="flex justify-end">
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Saving…'
                                        : isPaymentPage
                                          ? 'Save payment settings'
                                          : 'Save ticket settings'}
                                </Button>
                            </div>
                        </>
                    )}
                </form>

                {isPaymentPage && (
                    <section className="space-y-4">
                        {orders.data.length === 0 ? (
                            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                                No ticket orders yet.
                            </div>
                        ) : (
                            <>
                                <div className="overflow-x-auto rounded-xl border">
                                    <table className="w-full min-w-[1120px] text-sm">
                                        <thead className="bg-muted/40 text-left">
                                            <tr className="border-b">
                                                <th className="px-4 py-3 font-medium">
                                                    Attendee
                                                </th>
                                                <th className="px-4 py-3 font-medium">
                                                    Ticket
                                                </th>
                                                <th className="px-4 py-3 font-medium">
                                                    Total
                                                </th>
                                                <th className="px-4 py-3 font-medium">
                                                    Payment
                                                </th>
                                                <th className="px-4 py-3 font-medium">
                                                    Status
                                                </th>
                                                <th className="px-4 py-3 font-medium">
                                                    Submitted
                                                </th>
                                                <th className="px-4 py-3 font-medium">
                                                    Actions
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {orders.data.map((order) => {
                                                const refund = refundDetails[
                                                    order.id
                                                ] ?? {
                                                    reference: '',
                                                    note: '',
                                                };

                                                return (
                                                    <tr
                                                        key={`table-${order.id}`}
                                                        className="border-b align-top last:border-b-0"
                                                    >
                                                        <td className="px-4 py-4">
                                                            <p className="font-medium">
                                                                {
                                                                    order
                                                                        .attendee
                                                                        .name
                                                                }
                                                            </p>
                                                            <p className="text-muted-foreground">
                                                                {
                                                                    order
                                                                        .attendee
                                                                        .email
                                                                }
                                                            </p>
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {
                                                                    order.order_number
                                                                }
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-4">
                                                            <p className="font-medium">
                                                                {
                                                                    order.ticket_name
                                                                }
                                                            </p>
                                                            <p className="text-muted-foreground capitalize">
                                                                {order.ticket_category.replaceAll(
                                                                    '_',
                                                                    ' ',
                                                                )}
                                                            </p>
                                                            {order.discount_cents >
                                                                0 && (
                                                                <p className="text-xs text-muted-foreground">
                                                                    Discount:{' '}
                                                                    {formatPrice(
                                                                        order.discount_cents,
                                                                    )}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-4 font-semibold whitespace-nowrap">
                                                            {formatPrice(
                                                                order.total_cents,
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-4">
                                                            {order.payment ? (
                                                                <div className="space-y-1">
                                                                    <p className="font-medium capitalize">
                                                                        {
                                                                            order
                                                                                .payment
                                                                                .method
                                                                        }
                                                                    </p>
                                                                    <p className="text-muted-foreground capitalize">
                                                                        {
                                                                            order
                                                                                .payment
                                                                                .status
                                                                        }
                                                                    </p>
                                                                    {order
                                                                        .payment
                                                                        .reference_number && (
                                                                        <p className="text-xs text-muted-foreground">
                                                                            Ref:{' '}
                                                                            {
                                                                                order
                                                                                    .payment
                                                                                    .reference_number
                                                                            }
                                                                        </p>
                                                                    )}
                                                                    {order
                                                                        .payment
                                                                        .review_note && (
                                                                        <p className="max-w-[18rem] text-xs text-muted-foreground">
                                                                            Note:{' '}
                                                                            {
                                                                                order
                                                                                    .payment
                                                                                    .review_note
                                                                            }
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-muted-foreground">
                                                                    No payment
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-4">
                                                            <Badge
                                                                variant="outline"
                                                                className={
                                                                    order.status ===
                                                                    'paid'
                                                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                                        : order.status ===
                                                                            'pending_payment'
                                                                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                                                                          : order.status ===
                                                                              'refunded'
                                                                            ? 'border-slate-200 bg-slate-100 text-slate-700'
                                                                            : 'border-rose-200 bg-rose-50 text-rose-700'
                                                                }
                                                            >
                                                                {order.status.replaceAll(
                                                                    '_',
                                                                    ' ',
                                                                )}
                                                            </Badge>
                                                            <p className="mt-2 text-xs text-muted-foreground capitalize">
                                                                Registration:{' '}
                                                                {
                                                                    order
                                                                        .attendee
                                                                        .registration_status
                                                                }
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                                                            {formatDate(
                                                                order.created_at,
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-4 text-right">
                                                            {order.payment && (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="mb-2 gap-2"
                                                                    onClick={() =>
                                                                        setViewingProof(
                                                                            {
                                                                                orderId:
                                                                                    order.id,
                                                                                attendeeName:
                                                                                    order
                                                                                        .attendee
                                                                                        .name,
                                                                                orderNumber:
                                                                                    order.order_number,
                                                                                mimeType:
                                                                                    order
                                                                                        .payment
                                                                                        ?.proof_mime ??
                                                                                    'application/octet-stream',
                                                                                url: paymentProof.url(
                                                                                    {
                                                                                        event: event.id,
                                                                                        ticketOrder:
                                                                                            order.id,
                                                                                    },
                                                                                ),
                                                                                canReview:
                                                                                    order.status ===
                                                                                    'pending_payment',
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    <Eye className="size-4" />
                                                                    View proof
                                                                </Button>
                                                            )}
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        aria-label={`Actions for ${order.order_number}`}
                                                                    >
                                                                        <MoreHorizontal className="size-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end">
                                                                    <DropdownMenuItem
                                                                        onSelect={() =>
                                                                            setTransactionOrderId(
                                                                                order.id,
                                                                            )
                                                                        }
                                                                    >
                                                                        <ReceiptText className="size-4" />
                                                                        View
                                                                        transactions
                                                                    </DropdownMenuItem>
                                                                    {order.status ===
                                                                        'paid' &&
                                                                        order.total_cents >
                                                                            0 && (
                                                                            <DropdownMenuItem
                                                                                onSelect={() =>
                                                                                    setRefundDialogOrderId(
                                                                                        order.id,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <ReceiptText className="size-4" />
                                                                                Record
                                                                                refund
                                                                            </DropdownMenuItem>
                                                                        )}
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                {false &&
                                    orders.data.map((order) => {
                                        const refund = refundDetails[
                                            order.id
                                        ] ?? {
                                            reference: '',
                                            note: '',
                                        };

                                        return (
                                            <article
                                                key={order.id}
                                                className="space-y-4 rounded-xl border p-5"
                                            >
                                                <header className="flex flex-wrap items-start justify-between gap-3">
                                                    <div>
                                                        <h3 className="font-semibold">
                                                            {
                                                                order.attendee
                                                                    .name
                                                            }{' '}
                                                            ·{' '}
                                                            {order.ticket_name}
                                                        </h3>
                                                        <p className="text-sm text-muted-foreground">
                                                            {
                                                                order.attendee
                                                                    .email
                                                            }{' '}
                                                            ·{' '}
                                                            {order.order_number}{' '}
                                                            ·{' '}
                                                            {formatDate(
                                                                order.created_at,
                                                            )}
                                                        </p>
                                                    </div>
                                                    <span className="rounded-full border px-3 py-1 text-sm capitalize">
                                                        {order.status.replaceAll(
                                                            '_',
                                                            ' ',
                                                        )}
                                                    </span>
                                                </header>
                                                <dl className="grid gap-3 text-sm sm:grid-cols-3">
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            Total
                                                        </dt>
                                                        <dd className="font-semibold">
                                                            {formatPrice(
                                                                order.total_cents,
                                                            )}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            Ticket / discount
                                                        </dt>
                                                        <dd>
                                                            {formatPrice(
                                                                order.price_cents,
                                                            )}
                                                            {order.discount_cents >
                                                                0 &&
                                                                ` − ${formatPrice(order.discount_cents)}`}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            Registration status
                                                        </dt>
                                                        <dd className="capitalize">
                                                            {
                                                                order.attendee
                                                                    .registration_status
                                                            }
                                                        </dd>
                                                    </div>
                                                </dl>
                                                {order.payment && (
                                                    <div className="grid gap-2 rounded-lg bg-muted/40 p-4 text-sm">
                                                        <p>
                                                            Method:{' '}
                                                            <span className="font-medium capitalize">
                                                                {
                                                                    order
                                                                        .payment
                                                                        .method
                                                                }
                                                            </span>
                                                            {' · '}
                                                            <span className="capitalize">
                                                                {
                                                                    order
                                                                        .payment
                                                                        .status
                                                                }
                                                            </span>
                                                        </p>
                                                        {order.payment
                                                            .reference_number && (
                                                            <p>
                                                                Payment
                                                                reference:{' '}
                                                                {
                                                                    order
                                                                        .payment
                                                                        .reference_number
                                                                }
                                                            </p>
                                                        )}
                                                        <Button
                                                            type="button"
                                                            variant="link"
                                                            className="h-auto w-fit p-0 underline underline-offset-4"
                                                            onClick={() =>
                                                                setViewingProof(
                                                                    {
                                                                        orderId:
                                                                            order.id,
                                                                        attendeeName:
                                                                            order
                                                                                .attendee
                                                                                .name,
                                                                        orderNumber:
                                                                            order.order_number,
                                                                        mimeType:
                                                                            order
                                                                                .payment
                                                                                ?.proof_mime ??
                                                                            'application/octet-stream',
                                                                        url: paymentProof.url(
                                                                            {
                                                                                event: event.id,
                                                                                ticketOrder:
                                                                                    order.id,
                                                                            },
                                                                        ),
                                                                        canReview:
                                                                            order.status ===
                                                                            'pending_payment',
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            View private payment
                                                            proof
                                                        </Button>
                                                        {order.payment
                                                            .review_note && (
                                                            <p className="text-muted-foreground">
                                                                Review note:{' '}
                                                                {
                                                                    order
                                                                        .payment
                                                                        .review_note
                                                                }
                                                            </p>
                                                        )}
                                                        {order.payment
                                                            .refund_reference && (
                                                            <p>
                                                                Refund
                                                                reference:{' '}
                                                                {
                                                                    order
                                                                        .payment
                                                                        .refund_reference
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                                {order.status ===
                                                    'pending_payment' && (
                                                    <div className="flex flex-wrap gap-2 border-t pt-4">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            onClick={() =>
                                                                postOrderAction(
                                                                    approvePayment.url(
                                                                        {
                                                                            event: event.id,
                                                                            ticketOrder:
                                                                                order.id,
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            Verify payment
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                postOrderAction(
                                                                    rejectPayment.url(
                                                                        {
                                                                            event: event.id,
                                                                            ticketOrder:
                                                                                order.id,
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            Reject proof
                                                        </Button>
                                                    </div>
                                                )}
                                                {order.status === 'paid' &&
                                                    order.total_cents > 0 && (
                                                        <div className="grid gap-3 border-t pt-4 sm:grid-cols-[1fr_1fr_auto]">
                                                            <div className="grid gap-1">
                                                                <Label
                                                                    htmlFor={`refund-reference-${order.id}`}
                                                                >
                                                                    Refund
                                                                    reference
                                                                </Label>
                                                                <Input
                                                                    id={`refund-reference-${order.id}`}
                                                                    value={
                                                                        refund.reference
                                                                    }
                                                                    onChange={(
                                                                        change,
                                                                    ) =>
                                                                        setRefundDetails(
                                                                            (
                                                                                current,
                                                                            ) => ({
                                                                                ...current,
                                                                                [order.id]:
                                                                                    {
                                                                                        ...refund,
                                                                                        reference:
                                                                                            change
                                                                                                .target
                                                                                                .value,
                                                                                    },
                                                                            }),
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                            <div className="grid gap-1">
                                                                <Label
                                                                    htmlFor={`refund-note-${order.id}`}
                                                                >
                                                                    Refund note
                                                                </Label>
                                                                <Input
                                                                    id={`refund-note-${order.id}`}
                                                                    value={
                                                                        refund.note
                                                                    }
                                                                    onChange={(
                                                                        change,
                                                                    ) =>
                                                                        setRefundDetails(
                                                                            (
                                                                                current,
                                                                            ) => ({
                                                                                ...current,
                                                                                [order.id]:
                                                                                    {
                                                                                        ...refund,
                                                                                        note: change
                                                                                            .target
                                                                                            .value,
                                                                                    },
                                                                            }),
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                className="self-end"
                                                                disabled={
                                                                    refund.reference.trim() ===
                                                                        '' ||
                                                                    refund.note.trim() ===
                                                                        ''
                                                                }
                                                                onClick={() =>
                                                                    router.post(
                                                                        refundOrder.url(
                                                                            {
                                                                                event: event.id,
                                                                                ticketOrder:
                                                                                    order.id,
                                                                            },
                                                                        ),
                                                                        refund,
                                                                        {
                                                                            preserveScroll: true,
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                Record full
                                                                refund
                                                            </Button>
                                                        </div>
                                                    )}
                                                <details className="rounded-lg border p-3">
                                                    <summary className="cursor-pointer text-sm font-medium">
                                                        Transaction history (
                                                        {
                                                            order.transactions
                                                                .length
                                                        }
                                                        )
                                                    </summary>
                                                    <ol className="mt-3 grid gap-3">
                                                        {order.transactions.map(
                                                            (
                                                                transaction,
                                                                index,
                                                            ) => (
                                                                <li
                                                                    key={`${transaction.kind}-${index}`}
                                                                    className="text-sm"
                                                                >
                                                                    <p className="font-medium capitalize">
                                                                        {transaction.kind.replaceAll(
                                                                            '_',
                                                                            ' ',
                                                                        )}{' '}
                                                                        ·{' '}
                                                                        {
                                                                            transaction.status
                                                                        }
                                                                    </p>
                                                                    <p className="text-muted-foreground">
                                                                        {formatDate(
                                                                            transaction.created_at,
                                                                        )}{' '}
                                                                        ·{' '}
                                                                        {
                                                                            transaction.actor_name
                                                                        }
                                                                        {' · '}
                                                                        {formatPrice(
                                                                            transaction.amount_cents,
                                                                        )}
                                                                    </p>
                                                                    {transaction.note && (
                                                                        <p className="text-muted-foreground">
                                                                            {
                                                                                transaction.note
                                                                            }
                                                                        </p>
                                                                    )}
                                                                </li>
                                                            ),
                                                        )}
                                                    </ol>
                                                </details>
                                            </article>
                                        );
                                    })}
                            </>
                        )}
                        {orders.links.length > 3 && (
                            <nav
                                aria-label="Order pages"
                                className="flex flex-wrap justify-center gap-2"
                            >
                                {orders.links.map((link, index) => (
                                    <Button
                                        key={`${link.label}-${index}`}
                                        asChild
                                        size="sm"
                                        variant={
                                            link.active ? 'default' : 'outline'
                                        }
                                        disabled={!link.url}
                                    >
                                        <Link href={link.url ?? '#'}>
                                            {link.label
                                                .replace(/<[^>]*>/g, '')
                                                .replace('&laquo;', '«')
                                                .replace('&raquo;', '»')}
                                        </Link>
                                    </Button>
                                ))}
                            </nav>
                        )}
                    </section>
                )}
            </main>
            <Dialog
                open={transactionOrder !== undefined}
                onOpenChange={(open) => {
                    if (!open) {
                        setTransactionOrderId(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Transaction history</DialogTitle>
                    </DialogHeader>
                    {transactionOrder && (
                        <div className="space-y-1">
                            <p className="font-medium">
                                {transactionOrder.order_number}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {transactionOrder.attendee.name}
                            </p>
                            <ol className="relative mt-5 space-y-5 border-l pl-6">
                                {transactionOrder.transactions.map(
                                    (transaction, index) => (
                                        <li
                                            key={`${transaction.kind}-${index}`}
                                            className="relative"
                                        >
                                            <span className="absolute top-1 -left-[1.9rem] size-3 rounded-full border-2 border-background bg-primary ring-1 ring-primary/30" />
                                            <p className="font-medium capitalize">
                                                {transaction.kind.replaceAll(
                                                    '_',
                                                    ' ',
                                                )}{' '}
                                                <span className="font-normal text-muted-foreground">
                                                    · {transaction.status}
                                                </span>
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {formatDate(
                                                    transaction.created_at,
                                                )}{' '}
                                                · {transaction.actor_name} ·{' '}
                                                {formatPrice(
                                                    transaction.amount_cents,
                                                )}
                                            </p>
                                            {transaction.note && (
                                                <p className="text-sm text-muted-foreground">
                                                    {transaction.note}
                                                </p>
                                            )}
                                        </li>
                                    ),
                                )}
                            </ol>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
            <Dialog
                open={refundDialogOrder !== undefined}
                onOpenChange={(open) => {
                    if (!open) {
                        setRefundDialogOrderId(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Record full refund</DialogTitle>
                    </DialogHeader>
                    {refundDialogOrder && (
                        <div className="space-y-4">
                            <p className="text-sm text-muted-foreground">
                                Record the refund for{' '}
                                {refundDialogOrder.order_number}.
                            </p>
                            <div className="grid gap-2">
                                <Label htmlFor="refund-reference-dialog">
                                    Refund reference
                                </Label>
                                <Input
                                    id="refund-reference-dialog"
                                    placeholder="Refund reference"
                                    value={
                                        refundDetails[refundDialogOrder.id]
                                            ?.reference ?? ''
                                    }
                                    onChange={(change) =>
                                        setRefundDetails((current) => ({
                                            ...current,
                                            [refundDialogOrder.id]: {
                                                reference: change.target.value,
                                                note:
                                                    current[
                                                        refundDialogOrder.id
                                                    ]?.note ?? '',
                                            },
                                        }))
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="refund-note-dialog">
                                    Refund note
                                </Label>
                                <Input
                                    id="refund-note-dialog"
                                    placeholder="Refund note"
                                    value={
                                        refundDetails[refundDialogOrder.id]
                                            ?.note ?? ''
                                    }
                                    onChange={(change) =>
                                        setRefundDetails((current) => ({
                                            ...current,
                                            [refundDialogOrder.id]: {
                                                reference:
                                                    current[
                                                        refundDialogOrder.id
                                                    ]?.reference ?? '',
                                                note: change.target.value,
                                            },
                                        }))
                                    }
                                />
                            </div>
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setRefundDialogOrderId(null)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    disabled={
                                        !refundDetails[
                                            refundDialogOrder.id
                                        ]?.reference.trim() ||
                                        !refundDetails[
                                            refundDialogOrder.id
                                        ]?.note.trim()
                                    }
                                    onClick={() => {
                                        const refund = refundDetails[
                                            refundDialogOrder.id
                                        ] ?? {
                                            reference: '',
                                            note: '',
                                        };
                                        router.post(
                                            refundOrder.url({
                                                event: event.id,
                                                ticketOrder:
                                                    refundDialogOrder.id,
                                            }),
                                            refund,
                                            {
                                                preserveScroll: true,
                                                onSuccess: () =>
                                                    setRefundDialogOrderId(
                                                        null,
                                                    ),
                                            },
                                        );
                                    }}
                                >
                                    Record refund
                                </Button>
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
            <Dialog
                open={viewingProof !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setViewingProof(null);
                    }
                }}
            >
                <DialogContent className="flex h-[90svh] w-full max-w-5xl flex-col gap-4 overflow-hidden sm:max-w-5xl">
                    <DialogHeader>
                        <DialogTitle>
                            Payment proof
                            {viewingProof && ` · ${viewingProof.attendeeName}`}
                        </DialogTitle>
                    </DialogHeader>
                    {proofPreviewError && (
                        <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border bg-muted p-6 text-center text-sm text-destructive">
                            Unable to display this payment proof.{' '}
                            {proofPreviewError}
                        </div>
                    )}
                    {!proofPreviewUrl && !proofPreviewError && (
                        <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
                            Loading payment proof…
                        </div>
                    )}
                    {proofPreviewUrl &&
                        viewingProof?.mimeType.startsWith('image/') && (
                            <img
                                src={proofPreviewUrl}
                                alt={`Payment proof for ${viewingProof.attendeeName}`}
                                className="h-full min-h-0 w-full flex-1 rounded-md bg-muted object-contain"
                            />
                        )}
                    {proofPreviewUrl &&
                        viewingProof?.mimeType === 'application/pdf' && (
                            <iframe
                                src={proofPreviewUrl}
                                title={`Payment proof ${viewingProof.orderNumber}`}
                                className="min-h-0 flex-1 rounded-md border bg-background"
                            />
                        )}
                    {viewingProof?.canReview && (
                        <DialogFooter className="shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={processingPaymentAction !== null}
                                onClick={() =>
                                    (() => {
                                        setProcessingPaymentAction('reject');
                                        router.post(
                                            rejectPayment.url({
                                                event: event.id,
                                                ticketOrder:
                                                    viewingProof.orderId,
                                            }),
                                            {},
                                            {
                                                preserveScroll: true,
                                                onSuccess: () =>
                                                    setViewingProof(null),
                                                onFinish: () =>
                                                    setProcessingPaymentAction(
                                                        null,
                                                    ),
                                            },
                                        );
                                    })()
                                }
                            >
                                {processingPaymentAction === 'reject' && (
                                    <Loader2 className="size-4 animate-spin" />
                                )}
                                Reject payment
                            </Button>
                            <Button
                                type="button"
                                disabled={processingPaymentAction !== null}
                                onClick={() =>
                                    (() => {
                                        setProcessingPaymentAction('approve');
                                        router.post(
                                            approvePayment.url({
                                                event: event.id,
                                                ticketOrder:
                                                    viewingProof.orderId,
                                            }),
                                            {},
                                            {
                                                preserveScroll: true,
                                                onSuccess: () =>
                                                    setViewingProof(null),
                                                onFinish: () =>
                                                    setProcessingPaymentAction(
                                                        null,
                                                    ),
                                            },
                                        );
                                    })()
                                }
                            >
                                {processingPaymentAction === 'approve' && (
                                    <Loader2 className="size-4 animate-spin" />
                                )}
                                Approve payment
                            </Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

export default EventTickets;
