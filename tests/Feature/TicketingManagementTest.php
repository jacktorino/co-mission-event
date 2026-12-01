<?php

use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketOrder;
use App\Models\TicketPayment;
use App\Models\TicketPromotion;
use App\Models\TicketType;
use App\Models\User;
use App\Notifications\EventNoticeNotification;
use App\Notifications\RegistrationStatusNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @return array{event: Event, owner: User, ticket: TicketType}
 */
function makeTicketingEvent(
    int $priceCents = 10000,
    ?int $quantityLimit = 5,
): array {
    $event = Event::factory()->create();
    $owner = $event->organizer()->firstOrFail();
    $ticket = $event->ticketTypes()->create([
        'name' => 'Early bird',
        'category' => 'early_bird',
        'description' => 'Limited-rate entry.',
        'price_cents' => $priceCents,
        'quantity_limit' => $quantityLimit,
        'is_active' => true,
    ]);
    $event->update([
        'payment_instructions' => 'Send the transfer to the event organizer.',
    ]);

    return ['event' => $event, 'owner' => $owner, 'ticket' => $ticket];
}

/**
 * @return array<string, mixed>
 */
function paidTicketRegistrationPayload(
    TicketType $ticket,
    string $email,
    string $promoCode = '',
): array {
    return [
        'name' => 'Ticket Attendee',
        'email' => $email,
        'ticket_type_id' => $ticket->id,
        'promo_code' => $promoCode,
        'payment_method' => 'gcash',
        'reference_number' => 'GC-REFERENCE-123',
        'payment_proof' => 'data:image/png;base64,'.base64_encode((string) paymentProofImage()->getContent()),
    ];
}

function paymentProofImage(): UploadedFile
{
    $content = base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=',
        true,
    );

    if (! is_string($content)) {
        throw new RuntimeException('Invalid payment-proof fixture.');
    }

    return UploadedFile::fake()->createWithContent('transfer-proof.png', $content);
}

it('saves ticket categories, promo codes, and per-event payment instructions', function () {
    $event = Event::factory()->create();
    $owner = $event->organizer()->firstOrFail();

    $this->actingAs($owner)
        ->post(route('events.tickets.update', $event), [
            'tickets' => [
                [
                    'name' => 'VIP',
                    'category' => 'vip',
                    'description' => 'Priority seating.',
                    'price' => '250.00',
                    'quantity_limit' => '20',
                    'sales_starts_at' => null,
                    'sales_ends_at' => null,
                    'is_active' => true,
                ],
                [
                    'name' => 'Early Bird',
                    'category' => 'early_bird',
                    'description' => null,
                    'price' => '100',
                    'quantity_limit' => null,
                    'sales_starts_at' => null,
                    'sales_ends_at' => null,
                    'is_active' => true,
                ],
            ],
            'promotions' => [
                [
                    'code' => 'save20',
                    'discount_type' => 'percentage',
                    'discount_value' => '20',
                    'usage_limit' => '10',
                    'starts_at' => null,
                    'ends_at' => null,
                    'is_active' => true,
                ],
            ],
            'payment_instructions' => 'Pay through GCash or Maya.',
        ])
        ->assertRedirect()
        ->assertSessionHas('success', 'Ticketing settings saved.');

    $this->assertDatabaseHas('ticket_types', [
        'event_id' => $event->id,
        'name' => 'VIP',
        'category' => 'vip',
        'price_cents' => 25000,
        'quantity_limit' => 20,
    ]);
    $this->assertDatabaseHas('ticket_promotions', [
        'event_id' => $event->id,
        'code' => 'SAVE20',
        'discount_type' => 'percentage',
        'discount_value' => 20,
        'usage_limit' => 10,
    ]);
    expect($event->fresh()->payment_instructions)->toBe('Pay through GCash or Maya.');
});

it('uploads payment QR codes through the dedicated endpoint', function () {
    Storage::fake('public');
    $event = Event::factory()->create();
    $owner = $event->organizer()->firstOrFail();
    $file = paymentProofImage();

    $response = $this->actingAs($owner)
        ->postJson(
            route('events.tickets.payment-qr.store', [
                'event' => $event,
                'provider' => 'gcash',
            ]),
            ['qr' => 'data:image/png;base64,' . base64_encode((string) $file->getContent())],
        )
        ->assertOk()
        ->assertJsonPath('provider', 'gcash')
        ->assertJsonStructure(['provider', 'path', 'url']);

    $path = $event->fresh()->gcash_qr_path;

    expect($path)->not->toBeNull();
    expect($response->json('url'))->toBe('/storage/'.ltrim((string) $path, '/'));
    Storage::disk('public')->assertExists($path);
});

it('allows an event organizer with no explicit restrictions to manage tickets', function () {
    $event = Event::factory()->create();
    $organizer = User::factory()->create([
        'organization_id' => $event->organization_id,
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);
    $event->users()->attach($organizer, [
        'role' => 'organizer',
        'permissions' => json_encode([]),
    ]);

    $this->actingAs($organizer)
        ->get(route('events.tickets.index', $event))
        ->assertOk();
});

it('creates a paid order with a discount and lets organizers verify and refund it', function () {
    Notification::fake();
    Storage::fake('local');
    ['event' => $event, 'owner' => $owner, 'ticket' => $ticket] = makeTicketingEvent();
    TicketPromotion::factory()->create([
        'event_id' => $event->id,
        'code' => 'SAVE20',
        'discount_type' => 'percentage',
        'discount_value' => 20,
        'usage_limit' => 1,
        'is_active' => true,
    ]);

    $response = $this->post(
        route('events.registrations.store', $event->slug),
        paidTicketRegistrationPayload($ticket, 'buyer@example.com', 'save20'),
    );
    $registration = Registration::query()
        ->where('email', 'buyer@example.com')
        ->firstOrFail();
    $order = TicketOrder::query()
        ->where('registration_id', $registration->id)
        ->firstOrFail();
    $payment = TicketPayment::query()
        ->where('ticket_order_id', $order->id)
        ->firstOrFail();

    $response->assertRedirect(route('registrations.show', [
        'registration' => $registration->id,
        'token' => basename((string) $response->headers->get('Location')),
    ]));
    $this->get((string) $response->headers->get('Location'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('registrations/show')
            ->where('registration.ticket_order.order_number', $order->order_number)
            ->where('registration.ticket_order.total_cents', 8000)
            ->where('registration.ticket_order.payment_status', 'pending'),
        );

    expect($registration->status)->toBe('pending')
        ->and($order->price_cents)->toBe(10000)
        ->and($order->discount_cents)->toBe(2000)
        ->and($order->total_cents)->toBe(8000)
        ->and($order->status)->toBe('pending_payment')
        ->and($payment->method)->toBe('gcash')
        ->and($payment->status)->toBe('pending');
    Storage::disk('local')->assertExists($payment->proof_path);
    Notification::assertSentOnDemand(
        RegistrationStatusNotification::class,
        fn (RegistrationStatusNotification $notification): bool => $notification->status === 'pending',
    );

    $this->actingAs($owner)
        ->get(route('events.tickets.proof', [
            'event' => $event->id,
            'ticketOrder' => $order->id,
        ]))
        ->assertDownload("payment-proof-{$order->order_number}.png");

    $this->actingAs($owner)
        ->post(route('events.tickets.payments.approve', [
            'event' => $event->id,
            'ticketOrder' => $order->id,
        ]))
        ->assertRedirect()
        ->assertSessionHas('success', 'Payment verified.');

    expect($registration->fresh()->status)->toBe('confirmed')
        ->and($order->fresh()->status)->toBe('paid')
        ->and($payment->fresh()->status)->toBe('verified');
    Notification::assertSentOnDemand(
        EventNoticeNotification::class,
        fn (EventNoticeNotification $notification, array $channels, object $notifiable): bool => $notification->subject
            === 'Ticket confirmed: '.$event->title
            && str_contains($notification->message, $order->order_number)
            && $notifiable->routes['mail'] === 'buyer@example.com',
    );
    $this->assertDatabaseHas('attendee_communications', [
        'registration_id' => $registration->id,
        'kind' => 'ticket_confirmation',
        'subject' => 'Ticket confirmed: '.$event->title,
    ]);

    $this->post(route('events.tickets.refund', [
        'event' => $event->id,
        'ticketOrder' => $order->id,
    ]), [
        'reference' => 'REFUND-123',
        'note' => 'Refund sent through GCash.',
    ])
        ->assertRedirect()
        ->assertSessionHas('success', 'Refund recorded and ticket released.');

    expect($registration->fresh()->status)->toBe('cancelled')
        ->and($order->fresh()->status)->toBe('refunded')
        ->and($payment->fresh()->status)->toBe('refunded')
        ->and($payment->fresh()->refund_reference)->toBe('REFUND-123');
    $this->assertDatabaseHas('ticket_transactions', [
        'ticket_order_id' => $order->id,
        'kind' => 'refund_recorded',
        'reference' => 'REFUND-123',
    ]);
});

it('rejects invalid promo codes without creating an order or retaining uploaded proof', function () {
    Notification::fake();
    Storage::fake('local');
    ['event' => $event, 'ticket' => $ticket] = makeTicketingEvent();

    $this->post(
        route('events.registrations.store', $event->slug),
        paidTicketRegistrationPayload($ticket, 'invalid-promo@example.com', 'NOTREAL'),
    )->assertSessionHasErrors([
        'promo_code' => 'This promo code is invalid or no longer active.',
    ]);

    $this->assertDatabaseCount('registrations', 0);
    $this->assertDatabaseCount('ticket_orders', 0);
    Storage::disk('local')->assertDirectoryEmpty('ticket-payments');
    Notification::assertNothingSent();
});

it('rejects checkout after ticket inventory is reserved by another pending payment', function () {
    Notification::fake();
    Storage::fake('local');
    ['event' => $event, 'ticket' => $ticket] = makeTicketingEvent(quantityLimit: 1);

    $this->post(
        route('events.registrations.store', $event->slug),
        paidTicketRegistrationPayload($ticket, 'first-buyer@example.com'),
    )->assertRedirect();

    $this->post(
        route('events.registrations.store', $event->slug),
        paidTicketRegistrationPayload($ticket, 'second-buyer@example.com'),
    )->assertSessionHasErrors([
        'ticket_type_id' => 'This ticket has sold out.',
    ]);

    $this->assertDatabaseCount('registrations', 1);
    $this->assertDatabaseCount('ticket_orders', 1);
    $this->assertDatabaseCount('ticket_payments', 1);
    expect(TicketOrder::query()->value('status'))->toBe('pending_payment');
    expect(count(Storage::disk('local')->allFiles('ticket-payments')))->toBe(1);
});

it('keeps ticket settings and private payment proofs within the owning organization', function () {
    ['event' => $event, 'owner' => $owner, 'ticket' => $ticket] = makeTicketingEvent();
    Storage::fake('local');
    $this->post(
        route('events.registrations.store', $event->slug),
        paidTicketRegistrationPayload($ticket, 'secure-buyer@example.com'),
    )->assertRedirect();
    $order = TicketOrder::query()->firstOrFail();
    $otherOwner = User::factory()->organizationOwner()->create();
    $member = User::factory()->for($owner->organization)->create([
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);

    $this->actingAs($otherOwner)
        ->get(route('events.tickets.proof', [
            'event' => $event->id,
            'ticketOrder' => $order->id,
        ]))
        ->assertNotFound();

    $this->actingAs($member)
        ->get(route('events.tickets.index', $event->id))
        ->assertForbidden();

    $this->actingAs($otherOwner)
        ->put(route('events.tickets.update', $event), [
            'tickets' => [],
            'promotions' => [],
            'payment_instructions' => 'Unauthorized change',
        ])
        ->assertNotFound();

    expect($event->fresh()->payment_instructions)
        ->toBe('Send the transfer to the event organizer.');
});

it('renders ticket availability and payment instructions on the public event page', function () {
    ['event' => $event, 'ticket' => $ticket] = makeTicketingEvent();

    $this->get(route('events.show', $event->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/show')
            ->where('event.ticket_types.0.id', $ticket->id)
            ->where('event.ticket_types.0.price_cents', 10000)
            ->where('event.ticket_types.0.is_available', true)
            ->where('event.payment_instructions', 'Send the transfer to the event organizer.'),
        );
});

it('issues free tickets without asking for payment proof', function () {
    Notification::fake();
    ['event' => $event, 'ticket' => $ticket] = makeTicketingEvent(priceCents: 0);

    $this->post(route('events.registrations.store', $event->slug), [
        'name' => 'Free Attendee',
        'email' => 'free-attendee@example.com',
        'ticket_type_id' => $ticket->id,
    ])->assertRedirect();

    $registration = Registration::query()
        ->where('email', 'free-attendee@example.com')
        ->firstOrFail();
    $order = TicketOrder::query()
        ->where('registration_id', $registration->id)
        ->firstOrFail();

    expect($registration->status)->toBe('confirmed')
        ->and($order->status)->toBe('paid')
        ->and($order->total_cents)->toBe(0);
    $this->assertDatabaseMissing('ticket_payments', [
        'ticket_order_id' => $order->id,
    ]);
    $this->assertDatabaseHas('ticket_transactions', [
        'ticket_order_id' => $order->id,
        'kind' => 'ticket_issued',
        'amount_cents' => 0,
    ]);
});

it('prevents attendee imports from bypassing paid ticket checkout', function () {
    ['event' => $event, 'owner' => $owner] = makeTicketingEvent();
    $file = UploadedFile::fake()->createWithContent(
        'attendees.csv',
        "name,email\nImported Attendee,imported@example.com\n",
    );

    $this->actingAs($owner)
        ->post(route('events.attendees.import', $event->id), ['file' => $file])
        ->assertSessionHasErrors([
            'file' => 'Attendee CSV import is unavailable for events with paid tickets. Register attendees through ticket checkout.',
        ]);

    $this->assertDatabaseCount('registrations', 0);
});
