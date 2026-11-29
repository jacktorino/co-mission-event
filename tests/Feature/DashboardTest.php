<?php

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use App\Models\User;
use Database\Seeders\EventCategorySeeder;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('login'));
});

test('authenticated users can visit the dashboard', function () {
    $user = User::factory()->organizationOwner()->create();
    $this->actingAs($user);

    $response = $this->get(route('dashboard'));
    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('organizationName', $user->organization->name),
        );
});

test('organizers can open the event workspace by event id', function () {
    $organizer = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $organizer->id,
        'organization_id' => $organizer->organization_id,
    ]);

    $this->actingAs($organizer)
        ->get(route('events.manage', ['eventId' => $event->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/edit')
            ->where('event.id', $event->id)
            ->where('event.title', $event->title)
            ->where('event.can_edit', true),
        );
});

test('organizers cannot open another organization event workspace', function () {
    $organizer = User::factory()->organizationOwner()->create();
    $otherOrganizer = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $otherOrganizer->id,
        'organization_id' => $otherOrganizer->organization_id,
    ]);

    $this->actingAs($organizer)
        ->get(route('events.manage', ['eventId' => $event->id]))
        ->assertNotFound();
});

test('members without edit access retain the read-only event overview', function () {
    $owner = User::factory()->organizationOwner()->create();
    $member = User::factory()->create([
        'organization_id' => $owner->organization_id,
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);
    $event = Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
    ]);

    $this->actingAs($member)
        ->get(route('events.manage', ['eventId' => $event->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('my-events')
            ->where('selectedEvent.id', $event->id)
            ->where('selectedEvent.can_edit', false),
        );
});

test('only public published events expose share details in the event workspace', function () {
    $organizer = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $organizer->id,
        'organization_id' => $organizer->organization_id,
    ]);

    $this->actingAs($organizer)
        ->get(route('events.manage', ['eventId' => $event->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('event.public_url', route('events.show', $event->slug))
            ->where('event.public_qr_code_url', route('events.qr', $event->slug)),
        );

    $event->update(['visibility' => 'private']);

    $this->actingAs($organizer)
        ->get(route('events.manage', ['eventId' => $event->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('event.public_url', null)
            ->where('event.public_qr_code_url', null),
        );

    $event->update(['status' => 'draft', 'visibility' => 'public']);

    $this->actingAs($organizer)
        ->get(route('events.manage', ['eventId' => $event->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('event.public_url', null)
            ->where('event.public_qr_code_url', null),
        );
});

test('public event QR codes are served as SVG images', function () {
    $organizer = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $organizer->id,
        'organization_id' => $organizer->organization_id,
    ]);

    $response = $this->get(route('events.qr', $event->slug))
        ->assertOk()
        ->assertHeader('Content-Type', 'image/svg+xml; charset=UTF-8')
        ->assertSee('<svg', false);

    expect(str_contains($response->getContent(), '<?xml'))->toBeFalse();
});

test('private and draft event QR codes are not publicly accessible', function (array $attributes) {
    $organizer = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $organizer->id,
        'organization_id' => $organizer->organization_id,
    ]);
    $event->update($attributes);

    $this->get(route('events.qr', $event->slug))
        ->assertNotFound();
})->with([
    'private event' => [['visibility' => 'private']],
    'draft event' => [['status' => 'draft']],
]);

test('dashboard provides the selected event type template fields', function () {
    $user = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Weddings',
        'slug' => 'weddings',
        'icon' => 'heart',
        'color' => '#ec4899',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    EventType::create([
        'category_id' => $category->id,
        'name' => 'Wedding Ceremony',
        'slug' => 'wedding-ceremony',
        'template' => 'wedding',
    ]);

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('categories.0.types.0.template', 'wedding')
            ->where(
                'templates.wedding.sections.couple.fields.partner_one.label',
                'First Partner'
            ),
        );
});

test('authenticated users can save an event as a draft', function () {
    $user = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Weddings',
        'slug' => 'weddings',
        'icon' => 'heart',
        'color' => '#ec4899',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Wedding Ceremony',
        'slug' => 'wedding-ceremony',
        'template' => 'wedding',
    ]);

    $response = $this->actingAs($user)->post(route('events.store'), [
        'category_id' => $category->id,
        'event_type_id' => $eventType->id,
        'title' => 'Spring Wedding',
        'starts_at' => '2027-05-20 14:00:00',
        'template_data' => [
            'couple' => [
                'partner_one' => 'Alex',
                'partner_two' => 'Jordan',
            ],
        ],
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success', 'Event created successfully.');

    $this->assertDatabaseHas('events', [
        'organizer_id' => $user->id,
        'organization_id' => $user->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Spring Wedding',
        'status' => 'draft',
    ]);
    expect(Event::query()->where('title', 'Spring Wedding')->firstOrFail()->template_data)
        ->toBe([
            'couple' => [
                'partner_one' => 'Alex',
                'partner_two' => 'Jordan',
            ],
        ]);

    $this->get(route('my-events'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('my-events')
            ->where('events.data.0.title', 'Spring Wedding'),
        );
});

test('event type template required fields are validated', function () {
    $user = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Weddings',
        'slug' => 'weddings',
        'icon' => 'heart',
        'color' => '#ec4899',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Wedding Ceremony',
        'slug' => 'wedding-ceremony',
        'template' => 'wedding',
    ]);

    $this->actingAs($user)
        ->post(route('events.store'), [
            'category_id' => $category->id,
            'event_type_id' => $eventType->id,
            'title' => 'Spring Wedding',
            'starts_at' => '2027-05-20 14:00:00',
            'template_data' => [
                'couple' => [
                    'partner_one' => 'Alex',
                ],
            ],
        ])
        ->assertSessionHasErrors([
            'template_data.couple.partner_two',
        ]);

    $this->assertDatabaseMissing('events', [
        'organizer_id' => $user->id,
        'title' => 'Spring Wedding',
    ]);
});

test('event type template repeater data is saved', function () {
    $user = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Business and Corporate',
        'slug' => 'business-and-corporate',
        'icon' => 'briefcase',
        'color' => '#2563eb',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Business Conference',
        'slug' => 'business-conference',
        'template' => 'conference',
    ]);

    $this->actingAs($user)
        ->post(route('events.store'), [
            'category_id' => $category->id,
            'event_type_id' => $eventType->id,
            'title' => 'Product Summit',
            'starts_at' => '2027-05-20 14:00:00',
            'template_data' => [
                'basic' => [
                    'theme' => 'Responsible technology',
                ],
                'speakers' => [
                    [
                        'name' => 'Taylor Reed',
                        'title' => 'Engineer',
                        'bio' => 'Works on accessible products.',
                    ],
                ],
            ],
        ])
        ->assertRedirect();

    expect(Event::query()->where('title', 'Product Summit')->firstOrFail()->template_data)
        ->toBe([
            'basic' => [
                'theme' => 'Responsible technology',
            ],
            'speakers' => [
                [
                    'name' => 'Taylor Reed',
                    'title' => 'Engineer',
                    'bio' => 'Works on accessible products.',
                ],
            ],
        ]);
});

test('event category seeder creates configured event types', function () {
    $this->seed(EventCategorySeeder::class);

    $this->assertDatabaseHas('event_types', [
        'name' => 'Weddings',
        'slug' => 'social-and-private-weddings',
        'template' => 'wedding',
    ]);
});
