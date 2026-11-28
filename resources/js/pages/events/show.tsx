import { useState } from 'react';
import { Form, Head } from '@inertiajs/react';
import { store as registerForEvent } from '@/actions/App/Http/Controllers/RegistrationController';
import { EventCountdown } from '@/components/event-countdown';
import type { RegistrationQuestion } from '@/components/registration-question-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type PublicEvent = {
    slug: string;
    title: string;
    organization_name: string | null;
    description: string | null;
    venue: string | null;
    starts_at: string;
    ends_at: string | null;
    timezone: string;
    capacity: number | null;
    registration_count: number;
    registration_open: boolean;
    registration_requires_approval: boolean;
    registration_questions: RegistrationQuestion[];
    ticket_types: Array<{
        id: number;
        name: string;
        category: string;
        description: string | null;
        price_cents: number;
        quantity_limit: number | null;
        available_quantity: number | null;
        sales_starts_at: string | null;
        sales_ends_at: string | null;
        is_available: boolean;
    }>;
    payment_instructions: string | null;
    payment_qr_url: string | null;
    event_type: string | null;
    category: string | null;
    banner_url: string | null;
    gallery_urls: string[];
};

function formatPrice(priceCents: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(priceCents / 100);
}

function formatEventDate(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: timezone,
    }).format(new Date(value));
}

export default function PublicEvent({ event }: { event: PublicEvent }) {
    const firstAvailableTicket = event.ticket_types.find(
        (ticket) => ticket.is_available,
    );
    const [selectedTicketId, setSelectedTicketId] = useState(
        firstAvailableTicket?.id.toString() ?? '',
    );
    const selectedTicket = event.ticket_types.find(
        (ticket) => ticket.id.toString() === selectedTicketId,
    );

    return (
        <>
            <Head title={event.title} />
            <main className="mx-auto min-h-screen w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
                {event.banner_url ? (
                    <img
                        src={event.banner_url}
                        alt={`${event.title} banner`}
                        className="max-h-[32rem] w-full rounded-2xl object-cover"
                    />
                ) : (
                    <div className="flex min-h-56 items-end rounded-2xl bg-green-900 p-8 text-white sm:min-h-80">
                        <p className="text-sm font-semibold tracking-wide uppercase">
                            {event.category ?? 'Event'}
                        </p>
                    </div>
                )}

                <article className="space-y-6">
                    <header className="space-y-2">
                        {event.organization_name && (
                            <p className="text-sm font-medium text-muted-foreground">
                                {event.organization_name}
                            </p>
                        )}
                        <p className="text-sm font-medium text-primary">
                            {event.event_type ?? event.category ?? 'Event'}
                        </p>
                        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                            {event.title}
                        </h1>
                    </header>

                    <dl className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
                        <div>
                            <dt className="text-sm text-muted-foreground">
                                Starts
                            </dt>
                            <dd className="font-medium">
                                {formatEventDate(
                                    event.starts_at,
                                    event.timezone,
                                )}
                            </dd>
                        </div>
                        {event.ends_at && (
                            <div>
                                <dt className="text-sm text-muted-foreground">
                                    Ends
                                </dt>
                                <dd className="font-medium">
                                    {formatEventDate(
                                        event.ends_at,
                                        event.timezone,
                                    )}
                                </dd>
                            </div>
                        )}
                        {event.venue && (
                            <div>
                                <dt className="text-sm text-muted-foreground">
                                    Location
                                </dt>
                                <dd className="font-medium">{event.venue}</dd>
                            </div>
                        )}
                        {event.capacity && (
                            <div>
                                <dt className="text-sm text-muted-foreground">
                                    Capacity
                                </dt>
                                <dd className="font-medium">
                                    {event.capacity} attendees
                                </dd>
                            </div>
                        )}
                    </dl>

                    <EventCountdown
                        startsAt={event.starts_at}
                        endsAt={event.ends_at}
                        className="rounded-xl bg-green-50 p-4 text-base dark:bg-green-950/40"
                    />

                    <section
                        aria-label="Event registration"
                        className="space-y-5 rounded-xl border p-5"
                    >
                        <div>
                            <h2 className="text-xl font-semibold">
                                Register for this event
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {event.ticket_types.length > 0
                                    ? `${event.ticket_types.length} ticket option${event.ticket_types.length === 1 ? '' : 's'} available. One ticket per registration.`
                                    : event.capacity === null
                                      ? 'Registration is free and open to everyone.'
                                      : `${event.registration_count} of ${event.capacity} places are reserved.`}
                            </p>
                            {event.capacity !== null &&
                                event.registration_count >= event.capacity && (
                                    <p className="mt-2 text-sm font-medium text-amber-700 dark:text-amber-300">
                                        This event is full. You can still join
                                        the waitlist.
                                    </p>
                                )}
                        </div>

                        {event.registration_open ? (
                            <Form
                                action={registerForEvent.url({
                                    event: { slug: event.slug },
                                })}
                                method="post"
                                disableWhileProcessing
                                className="grid gap-4 sm:grid-cols-2"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        {event.ticket_types.length > 0 && (
                                            <div className="grid gap-2 sm:col-span-2">
                                                <Label htmlFor="ticket-type">
                                                    Ticket
                                                </Label>
                                                <select
                                                    id="ticket-type"
                                                    name="ticket_type_id"
                                                    value={selectedTicketId}
                                                    onChange={(change) =>
                                                        setSelectedTicketId(
                                                            change.target.value,
                                                        )
                                                    }
                                                    required
                                                    className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                >
                                                    <option value="" disabled>
                                                        Select a ticket
                                                    </option>
                                                    {event.ticket_types.map(
                                                        (ticket) => (
                                                            <option
                                                                key={ticket.id}
                                                                value={
                                                                    ticket.id
                                                                }
                                                                disabled={
                                                                    !ticket.is_available
                                                                }
                                                            >
                                                                {ticket.name} ·{' '}
                                                                {formatPrice(
                                                                    ticket.price_cents,
                                                                )}
                                                                {ticket.available_quantity !==
                                                                    null &&
                                                                    ` · ${ticket.available_quantity} left`}
                                                                {!ticket.is_available &&
                                                                    ' · Unavailable'}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                {selectedTicket?.description && (
                                                    <p className="text-sm text-muted-foreground">
                                                        {
                                                            selectedTicket.description
                                                        }
                                                    </p>
                                                )}
                                                {errors.ticket_type_id && (
                                                    <p className="text-sm text-destructive">
                                                        {errors.ticket_type_id}
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        <div className="grid gap-2">
                                            <Label htmlFor="attendee-name">
                                                Full name
                                            </Label>
                                            <Input
                                                id="attendee-name"
                                                name="name"
                                                autoComplete="name"
                                                maxLength={255}
                                                required
                                            />
                                            {errors.name && (
                                                <p className="text-sm text-destructive">
                                                    {errors.name}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="attendee-email">
                                                Email address
                                            </Label>
                                            <Input
                                                id="attendee-email"
                                                name="email"
                                                type="email"
                                                autoComplete="email"
                                                maxLength={255}
                                                required
                                            />
                                            {errors.email && (
                                                <p className="text-sm text-destructive">
                                                    {errors.email}
                                                </p>
                                            )}
                                        </div>

                                        {event.registration_questions.map(
                                            (question) => (
                                                <div
                                                    key={question.id}
                                                    className="grid gap-2 sm:col-span-2"
                                                >
                                                    <Label
                                                        htmlFor={`answer-${question.id}`}
                                                    >
                                                        {question.label}
                                                        {question.required
                                                            ? ' *'
                                                            : ''}
                                                    </Label>
                                                    {question.type ===
                                                    'long_text' ? (
                                                        <textarea
                                                            id={`answer-${question.id}`}
                                                            name={`answers[${question.id}]`}
                                                            rows={4}
                                                            required={
                                                                question.required
                                                            }
                                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                        />
                                                    ) : question.type ===
                                                      'single_choice' ? (
                                                        <select
                                                            id={`answer-${question.id}`}
                                                            name={`answers[${question.id}]`}
                                                            required={
                                                                question.required
                                                            }
                                                            defaultValue=""
                                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                        >
                                                            <option value="">
                                                                Select an answer
                                                            </option>
                                                            {(
                                                                question.options ??
                                                                []
                                                            ).map((option) => (
                                                                <option
                                                                    key={option}
                                                                    value={
                                                                        option
                                                                    }
                                                                >
                                                                    {option}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ) : question.type ===
                                                      'checkbox' ? (
                                                        <label className="flex items-center gap-2 text-sm">
                                                            <input
                                                                id={`answer-${question.id}`}
                                                                name={`answers[${question.id}]`}
                                                                type="checkbox"
                                                                value="1"
                                                                required={
                                                                    question.required
                                                                }
                                                                className="accent-green-700"
                                                            />
                                                            Yes
                                                        </label>
                                                    ) : (
                                                        <Input
                                                            id={`answer-${question.id}`}
                                                            name={`answers[${question.id}]`}
                                                            maxLength={255}
                                                            required={
                                                                question.required
                                                            }
                                                        />
                                                    )}
                                                    {errors[
                                                        `answers.${question.id}`
                                                    ] && (
                                                        <p className="text-sm text-destructive">
                                                            {
                                                                errors[
                                                                    `answers.${question.id}`
                                                                ]
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                            ),
                                        )}

                                        {selectedTicket !== undefined &&
                                            selectedTicket.price_cents > 0 && (
                                                <div className="grid gap-4 rounded-lg bg-muted/40 p-4 sm:col-span-2">
                                                    <div>
                                                        <h3 className="font-semibold">
                                                            Manual payment ·{' '}
                                                            {formatPrice(
                                                                selectedTicket.price_cents,
                                                            )}
                                                        </h3>
                                                        <p className="mt-1 text-sm text-muted-foreground">
                                                            Your order will be
                                                            reserved while the
                                                            organizer verifies
                                                            your payment proof.
                                                            Refunds are handled
                                                            manually by the
                                                            organizer.
                                                        </p>
                                                    </div>
                                                    {event.payment_qr_url && (
                                                        <img
                                                            src={
                                                                event.payment_qr_url
                                                            }
                                                            alt={`${event.title} payment QR code`}
                                                            className="max-h-64 w-fit rounded-lg border bg-white p-2"
                                                        />
                                                    )}
                                                    {event.payment_instructions && (
                                                        <p className="text-sm whitespace-pre-line">
                                                            {
                                                                event.payment_instructions
                                                            }
                                                        </p>
                                                    )}
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="payment-method">
                                                            Payment method
                                                        </Label>
                                                        <select
                                                            id="payment-method"
                                                            name="payment_method"
                                                            required
                                                            defaultValue=""
                                                            className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                                        >
                                                            <option
                                                                value=""
                                                                disabled
                                                            >
                                                                Select a method
                                                            </option>
                                                            <option value="gcash">
                                                                GCash
                                                            </option>
                                                            <option value="maya">
                                                                Maya
                                                            </option>
                                                            <option value="manual">
                                                                Other manual
                                                                transfer
                                                            </option>
                                                        </select>
                                                        {errors.payment_method && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.payment_method
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="reference-number">
                                                            Transfer reference
                                                            number
                                                        </Label>
                                                        <Input
                                                            id="reference-number"
                                                            name="reference_number"
                                                            maxLength={100}
                                                        />
                                                        {errors.reference_number && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.reference_number
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="payment-proof">
                                                            Payment proof (image
                                                            or PDF, up to 5 MB)
                                                        </Label>
                                                        <Input
                                                            id="payment-proof"
                                                            name="payment_proof"
                                                            type="file"
                                                            accept="image/jpeg,image/png,image/webp,application/pdf"
                                                            required
                                                        />
                                                        {errors.payment_proof && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.payment_proof
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="promo-code">
                                                            Promo code
                                                            (optional)
                                                        </Label>
                                                        <Input
                                                            id="promo-code"
                                                            name="promo_code"
                                                            maxLength={32}
                                                            autoCapitalize="characters"
                                                        />
                                                        {errors.promo_code && (
                                                            <p className="text-sm text-destructive">
                                                                {
                                                                    errors.promo_code
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                        <p className="text-sm text-muted-foreground sm:col-span-2">
                                            {event.registration_requires_approval
                                                ? 'Your registration will be confirmed after organizer approval.'
                                                : 'A confirmation email will be sent to you.'}
                                        </p>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="sm:col-span-2 sm:justify-self-start"
                                        >
                                            {processing
                                                ? 'Submitting…'
                                                : event.ticket_types.length >
                                                        0 &&
                                                    firstAvailableTicket ===
                                                        undefined
                                                  ? 'Tickets unavailable'
                                                  : event.capacity !== null &&
                                                      event.registration_count >=
                                                          event.capacity
                                                    ? 'Join waitlist'
                                                    : 'Register'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Registration is closed because the event has
                                started.
                            </p>
                        )}
                    </section>

                    {event.description && (
                        <section className="space-y-2">
                            <h2 className="text-xl font-semibold">
                                About this event
                            </h2>
                            <p className="whitespace-pre-line text-muted-foreground">
                                {event.description}
                            </p>
                        </section>
                    )}

                    {event.gallery_urls.length > 0 && (
                        <section className="space-y-3">
                            <h2 className="text-xl font-semibold">Gallery</h2>
                            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                                {event.gallery_urls.map((url) => (
                                    <img
                                        key={url}
                                        src={url}
                                        alt={`${event.title} gallery`}
                                        className="aspect-[4/3] size-full rounded-lg object-cover"
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </article>
            </main>
        </>
    );
}
