import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePoll } from '@inertiajs/react';
import { Eye, Loader2, MoreHorizontal, ReceiptText, Search } from 'lucide-react';
import {
    approvePayment,
    proof as paymentProof,
    refund as refundOrder,
    rejectPayment,
} from '@/actions/App/Http/Controllers/TicketingController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Order = {
    id: number;
    order_number: string;
    ticket_name: string;
    ticket_category: string;
    discount_cents: number;
    total_cents: number;
    status: string;
    created_at: string | null;
    attendee: { name: string; email: string; registration_status: string };
    payment: {
        method: string;
        reference_number: string | null;
        status: string;
        review_note: string | null;
        proof_mime: string;
    } | null;
    transactions: Array<{
        kind: string;
        status: string;
        amount_cents: number;
        note: string | null;
        created_at: string | null;
        actor_name: string;
    }>;
};

type Props = {
    event: { id: number; title: string };
    orders: {
        data: Order[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    orderCounts: Record<string, number>;
};

const price = (cents: number) =>
    new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(cents / 100);

const date = (value: string | null) =>
    value === null
        ? '—'
        : new Intl.DateTimeFormat(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
              hour12: true,
          }).format(new Date(value));

const statusClass = (status: string) =>
    status === 'paid'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : status === 'pending_payment'
          ? 'border-amber-200 bg-amber-50 text-amber-700'
          : status === 'refunded'
            ? 'border-slate-200 bg-slate-100 text-slate-700'
            : 'border-rose-200 bg-rose-50 text-rose-700';

export default function VerifyPayments({ event, orders, orderCounts }: Props) {
    usePoll(5000, {
        only: ['orders', 'orderCounts', 'eventNavigation'],
    });
    const [search, setSearch] = useState('');
    const [proof, setProof] = useState<{
        orderId: number;
        attendeeName: string;
        orderNumber: string;
        mimeType: string;
        url: string;
        canReview: boolean;
    } | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [action, setAction] = useState<'approve' | 'reject' | null>(null);
    const [transactionId, setTransactionId] = useState<number | null>(null);
    const [refundId, setRefundId] = useState<number | null>(null);
    const [refunds, setRefunds] = useState<Record<number, { reference: string; note: string }>>({});

    const filteredOrders = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return orders.data;
        return orders.data.filter((order) =>
            [
                order.attendee.name,
                order.attendee.email,
                order.order_number,
                order.ticket_name,
                order.status,
                order.payment?.method ?? '',
                order.payment?.reference_number ?? '',
            ].some((value) => value.toLowerCase().includes(query)),
        );
    }, [orders.data, search]);
    const transactionOrder = orders.data.find((order) => order.id === transactionId);
    const refundOrderRecord = orders.data.find((order) => order.id === refundId);
    const refund = refundOrderRecord ? refunds[refundOrderRecord.id] ?? { reference: '', note: '' } : { reference: '', note: '' };

    useEffect(() => {
        if (!proof) {
            setPreview(null);
            setPreviewError(null);
            return;
        }
        const controller = new AbortController();
        let objectUrl: string | null = null;
        void fetch(proof.url, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then(async (response) => {
                if (!response.ok) throw new Error(`The server returned ${response.status}.`);
                return (await response.json()) as { mime_type: string; contents: string };
            })
            .then((payload) => {
                if (!payload.mime_type.startsWith('image/') && payload.mime_type !== 'application/pdf') {
                    throw new Error('The uploaded file type cannot be previewed.');
                }
                const bytes = Uint8Array.from(window.atob(payload.contents), (character) => character.charCodeAt(0));
                objectUrl = URL.createObjectURL(new Blob([bytes], { type: payload.mime_type }));
                setPreview(objectUrl);
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) setPreviewError(error instanceof Error ? error.message : 'The payment proof could not be loaded.');
            });
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [proof]);

    function updateRefund(field: 'reference' | 'note', value: string) {
        if (refundId === null) return;
        setRefunds((current) => ({
            ...current,
            [refundId]: { ...refund, [field]: value },
        }));
    }

    return (
        <>
            <Head title={`Verify Payments - ${event.title}`} />
            <main className="mx-auto w-full max-w-375 space-y-8 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Verify Payments</h1>
                        <p className="text-muted-foreground">{event.title} · PHP · Manual payment verification</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-sm">
                        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Awaiting payment: {orderCounts.pending_payment ?? 0}</Badge>
                        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Paid: {orderCounts.paid ?? 0}</Badge>
                        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-700">Refunded: {orderCounts.refunded ?? 0}</Badge>
                    </div>
                </header>
                <section className="space-y-4">
                    <div className="flex justify-end">
                        <div className="relative w-full sm:w-80">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 stroke-2 text-muted-foreground" aria-hidden="true" />
                            <Input value={search} onChange={(change) => setSearch(change.target.value)} placeholder="Search attendee, order, or payment..." aria-label="Search payments" className="h-10 rounded-lg pl-9" />
                        </div>
                    </div>
                    {orders.data.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No ticket orders yet.</div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No payments match “{search}”.</div>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full min-w-260 text-sm">
                                <thead className="bg-muted/40 text-left"><tr className="border-b">
                                    <th className="px-4 py-3 font-medium">Attendee</th><th className="px-4 py-3 font-medium">Ticket</th><th className="px-4 py-3 font-medium">Total</th><th className="px-4 py-3 font-medium">Payment</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Submitted</th><th className="px-4 py-3 text-right font-medium">Actions</th>
                                </tr></thead>
                                <tbody>{filteredOrders.map((order) => (
                                    <tr key={order.id} className="border-b align-top last:border-b-0">
                                        <td className="px-4 py-4"><p className="font-medium">{order.attendee.name}</p><p className="text-muted-foreground">{order.attendee.email}</p></td>
                                        <td className="px-4 py-4"><p className="font-medium">{order.ticket_name}</p><p className="capitalize text-muted-foreground">{order.ticket_category.replaceAll('_', ' ')}</p>{order.discount_cents > 0 && <p className="text-xs text-muted-foreground">Discount: {price(order.discount_cents)}</p>}</td>
                                        <td className="whitespace-nowrap px-4 py-4 font-semibold">{price(order.total_cents)}</td>
                                        <td className="px-4 py-4">{order.payment ? <div className="space-y-1"><p className="font-medium capitalize">{order.payment.method}</p>{order.payment.reference_number && <p className="text-xs text-muted-foreground">Ref: {order.payment.reference_number}</p>}{order.payment.review_note && <p className="max-w-[18rem] text-xs text-muted-foreground">Note: {order.payment.review_note}</p>}</div> : <span className="text-muted-foreground">No payment</span>}</td>
                                        <td className="min-w-36 whitespace-nowrap px-4 py-4"><Badge variant="outline" className={statusClass(order.status)}>{order.status.replaceAll('_', ' ')}</Badge></td>
                                        <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{date(order.created_at)}</td>
                                        <td className="px-4 py-4 text-right">{order.payment && <Button type="button" variant="outline" size="sm" className="mb-2 gap-2" onClick={() => setProof({ orderId: order.id, attendeeName: order.attendee.name, orderNumber: order.order_number, mimeType: order.payment?.proof_mime ?? 'application/octet-stream', url: paymentProof.url({ event: event.id, ticketOrder: order.id }), canReview: order.status === 'pending_payment' })}><Eye className="size-4" />View proof</Button>}<DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${order.order_number}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setTransactionId(order.id)}><ReceiptText className="size-4" />View transactions</DropdownMenuItem>{order.status === 'paid' && order.total_cents > 0 && <DropdownMenuItem onSelect={() => setRefundId(order.id)}><ReceiptText className="size-4" />Record refund</DropdownMenuItem>}</DropdownMenuContent></DropdownMenu></td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                    )}
                    {orders.links.length > 3 && <nav aria-label="Order pages" className="flex flex-wrap justify-center gap-2">{orders.links.map((link, index) => <Button key={`${link.label}-${index}`} asChild size="sm" variant={link.active ? 'default' : 'outline'} disabled={!link.url}><Link href={link.url ?? '#'}>{link.label.replace(/<[^>]*>/g, '').replace('&laquo;', '«').replace('&raquo;', '»')}</Link></Button>)}</nav>}
                </section>
            </main>
            <Dialog open={transactionOrder !== undefined} onOpenChange={(open) => !open && setTransactionId(null)}><DialogContent className="max-w-xl"><DialogHeader><DialogTitle>Transaction history</DialogTitle></DialogHeader>{transactionOrder && <><p className="font-medium">{transactionOrder.order_number}</p><p className="text-sm text-muted-foreground">{transactionOrder.attendee.name}</p><ol className="relative mt-5 space-y-5 border-l pl-6">{transactionOrder.transactions.map((transaction, index) => <li key={`${transaction.kind}-${index}`} className="relative"><span className="-left-8 absolute top-1 size-3 rounded-full border-2 border-background bg-primary ring-1 ring-primary/30" /><p className="font-medium capitalize">{transaction.kind.replaceAll('_', ' ')} <span className="font-normal text-muted-foreground">· {transaction.status}</span></p><p className="text-sm text-muted-foreground">{date(transaction.created_at)} · {transaction.actor_name} · {price(transaction.amount_cents)}</p>{transaction.note && <p className="text-sm text-muted-foreground">{transaction.note}</p>}</li>)}</ol></>}</DialogContent></Dialog>
            <Dialog open={refundOrderRecord !== undefined} onOpenChange={(open) => !open && setRefundId(null)}><DialogContent><DialogHeader><DialogTitle>Record full refund</DialogTitle></DialogHeader>{refundOrderRecord && <div className="space-y-4"><p className="text-sm text-muted-foreground">Record the refund for {refundOrderRecord.order_number}.</p><div className="grid gap-2"><Label htmlFor="refund-reference-dialog">Refund reference</Label><Input id="refund-reference-dialog" placeholder="Refund reference" value={refund.reference} onChange={(change) => updateRefund('reference', change.target.value)} /></div><div className="grid gap-2"><Label htmlFor="refund-note-dialog">Refund note</Label><Input id="refund-note-dialog" placeholder="Refund note" value={refund.note} onChange={(change) => updateRefund('note', change.target.value)} /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setRefundId(null)}>Cancel</Button><Button type="button" disabled={!refund.reference.trim() || !refund.note.trim()} onClick={() => router.post(refundOrder.url({ event: event.id, ticketOrder: refundOrderRecord.id }), refund, { preserveScroll: true, onSuccess: () => setRefundId(null) })}>Record refund</Button></DialogFooter></div>}</DialogContent></Dialog>
            <Dialog open={proof !== null} onOpenChange={(open) => !open && setProof(null)}><DialogContent className="flex h-[90svh] w-full max-w-5xl flex-col gap-4 overflow-hidden sm:max-w-5xl"><DialogHeader><DialogTitle>Payment proof{proof && ` · ${proof.attendeeName}`}</DialogTitle></DialogHeader>{previewError && <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border bg-muted p-6 text-center text-sm text-destructive">Unable to display this payment proof. {previewError}</div>}{!preview && !previewError && <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">Loading payment proof…</div>}{preview && proof?.mimeType.startsWith('image/') && <img src={preview} alt={`Payment proof for ${proof.attendeeName}`} className="h-full min-h-0 w-full flex-1 rounded-md bg-muted object-contain" />}{preview && proof?.mimeType === 'application/pdf' && <iframe src={preview} title={`Payment proof ${proof.orderNumber}`} className="min-h-0 flex-1 rounded-md border bg-background" />}{proof?.canReview && <DialogFooter className="shrink-0"><Button type="button" variant="outline" disabled={action !== null} onClick={() => { setAction('reject'); router.post(rejectPayment.url({ event: event.id, ticketOrder: proof.orderId }), {}, { preserveScroll: true, onSuccess: () => setProof(null), onFinish: () => setAction(null) }); }}>{action === 'reject' && <Loader2 className="size-4 animate-spin" />}Reject payment</Button><Button type="button" disabled={action !== null} onClick={() => { setAction('approve'); router.post(approvePayment.url({ event: event.id, ticketOrder: proof.orderId }), {}, { preserveScroll: true, onSuccess: () => setProof(null), onFinish: () => setAction(null) }); }}>{action === 'approve' && <Loader2 className="size-4 animate-spin" />}Approve payment</Button></DialogFooter>}</DialogContent></Dialog>
        </>
    );
}
