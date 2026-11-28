<?php

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function eventManagementImage(string $filename): UploadedFile
{
    $content = base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=',
        true,
    );

    if (! is_string($content)) {
        throw new RuntimeException('Invalid image test fixture.');
    }

    return UploadedFile::fake()->createWithContent($filename, $content);
}

beforeEach(function (): void {
    $this->user = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Community',
        'slug' => 'community',
        'icon' => 'users',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $this->eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Community gathering',
        'slug' => 'community-gathering',
        'template' => 'general',
    ]);
    $this->event = Event::create([
        'organizer_id' => $this->user->id,
        'organization_id' => $this->user->organization_id,
        'event_type_id' => $this->eventType->id,
        'title' => 'Community Gathering',
        'slug' => 'community-gathering-test',
        'description' => 'Meet your community.',
        'venue' => 'City Hall',
        'starts_at' => '2027-05-20 06:00:00',
        'capacity' => 100,
        'timezone' => 'Asia/Manila',
        'visibility' => 'public',
        'status' => 'draft',
    ]);
});

test('event creation stores timezone, visibility, banner, and gallery media', function () {
    Storage::fake('public');

    $banner = eventManagementImage('banner.png');
    $gallery = eventManagementImage('gallery.png');

    $this->actingAs($this->user)
        ->post(route('events.store'), [
            'event_type_id' => $this->eventType->id,
            'title' => 'Pacific Community Day',
            'description' => 'A day for the community.',
            'venue' => 'Waterfront',
            'starts_at' => '2027-05-20T14:00',
            'ends_at' => '2027-05-20T16:00',
            'capacity' => 250,
            'timezone' => 'Asia/Manila',
            'visibility' => 'private',
            'banner' => $banner,
            'gallery' => [$gallery],
        ])
        ->assertRedirect()
        ->assertSessionHas('success', 'Event created successfully.');

    $createdEvent = Event::query()
        ->where('title', 'Pacific Community Day')
        ->firstOrFail();

    expect($createdEvent->starts_at->toIso8601String())
        ->toBe('2027-05-20T06:00:00+00:00')
        ->and($createdEvent->ends_at?->toIso8601String())
        ->toBe('2027-05-20T08:00:00+00:00')
        ->and($createdEvent->timezone)
        ->toBe('Asia/Manila')
        ->and($createdEvent->visibility)
        ->toBe('private');

    Storage::disk('public')->assertExists($createdEvent->banner_path);
    Storage::disk('public')->assertExists($createdEvent->gallery_paths[0]);
});

test('event managers can edit event details and convert local times to utc', function () {
    $this->actingAs($this->user)
        ->get(route('events.edit', $this->event))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/edit')
            ->where('event.starts_at', '2027-05-20T14:00')
            ->where('event.timezone', 'Asia/Manila'),
        );

    $this->put(route('events.update', $this->event), [
        'title' => 'Updated community gathering',
        'description' => 'Updated event details.',
        'venue' => 'Convention Center',
        'starts_at' => '2027-05-21T14:30',
        'ends_at' => '2027-05-21T16:30',
        'capacity' => 150,
        'timezone' => 'Asia/Manila',
        'visibility' => 'private',
    ])
        ->assertRedirect(route('my-events'));

    $this->event->refresh();

    expect($this->event->title)->toBe('Updated community gathering')
        ->and($this->event->starts_at->toIso8601String())
        ->toBe('2027-05-21T06:30:00+00:00')
        ->and($this->event->capacity)->toBe(150)
        ->and($this->event->visibility)->toBe('private');
});

test('event managers can duplicate an event as a draft with independent media', function () {
    Storage::fake('public');
    Storage::disk('public')->put('events/banners/original.jpg', 'image');
    Storage::disk('public')->put('events/gallery/original.jpg', 'image');
    $this->event->update([
        'banner_path' => 'events/banners/original.jpg',
        'gallery_paths' => ['events/gallery/original.jpg'],
        'status' => 'published',
    ]);

    $this->actingAs($this->user)
        ->post(route('events.duplicate', $this->event))
        ->assertRedirect(route('my-events'));

    $duplicate = Event::query()->where('title', 'Copy of Community Gathering')->firstOrFail();

    expect($duplicate->status)->toBe('draft')
        ->and($duplicate->slug)->not->toBe($this->event->slug)
        ->and($duplicate->banner_path)->not->toBe($this->event->banner_path)
        ->and($duplicate->gallery_paths[0])->not->toBe($this->event->gallery_paths[0]);

    Storage::disk('public')->assertExists($duplicate->banner_path);
    Storage::disk('public')->assertExists($duplicate->gallery_paths[0]);
});

test('updating event media replaces and removes the previous files', function () {
    Storage::fake('public');
    Storage::disk('public')->put('events/banners/old.png', 'old banner');
    Storage::disk('public')->put('events/gallery/old.png', 'old gallery');
    $this->event->update([
        'banner_path' => 'events/banners/old.png',
        'gallery_paths' => ['events/gallery/old.png'],
    ]);

    $this->actingAs($this->user)
        ->put(route('events.update', $this->event), [
            'title' => $this->event->title,
            'description' => $this->event->description,
            'venue' => $this->event->venue,
            'starts_at' => '2027-05-20T14:00',
            'ends_at' => null,
            'capacity' => $this->event->capacity,
            'timezone' => 'Asia/Manila',
            'visibility' => 'public',
            'banner' => eventManagementImage('new-banner.png'),
            'gallery' => [eventManagementImage('new-gallery.png')],
        ])
        ->assertRedirect(route('my-events'));

    $this->event->refresh();

    expect($this->event->banner_path)->not->toBe('events/banners/old.png')
        ->and($this->event->gallery_paths)
        ->not->toContain('events/gallery/old.png');

    Storage::disk('public')->assertMissing('events/banners/old.png');
    Storage::disk('public')->assertMissing('events/gallery/old.png');
    Storage::disk('public')->assertExists($this->event->banner_path);
    Storage::disk('public')->assertExists($this->event->gallery_paths[0]);
});

test('event managers can publish, return to draft, and archive events', function () {
    $this->actingAs($this->user)
        ->post(route('events.publish', $this->event))
        ->assertRedirect(route('my-events'));

    expect($this->event->fresh()->status)->toBe('published');

    $this->post(route('events.draft', $this->event))
        ->assertRedirect(route('my-events'));
    expect($this->event->fresh()->status)->toBe('draft');

    $this->post(route('events.archive', $this->event))
        ->assertRedirect(route('my-events'));
    expect($this->event->fresh()->status)->toBe('archived');
    $this->get(route('events.show', $this->event->slug))->assertNotFound();

    $this->post(route('events.draft', $this->event))
        ->assertRedirect(route('my-events'));
    expect($this->event->fresh()->status)->toBe('draft');
});

test('only published public events have a public event page', function () {
    $this->event->update(['status' => 'published']);

    $this->get(route('events.show', $this->event->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/show')
            ->where('event.title', 'Community Gathering')
            ->where('event.organization_name', $this->user->organization->name)
            ->where('event.timezone', 'Asia/Manila'),
        );

    $this->event->update(['visibility' => 'private']);
    $this->get(route('events.show', $this->event->slug))->assertNotFound();

    $this->event->update(['visibility' => 'public', 'status' => 'draft']);
    $this->get(route('events.show', $this->event->slug))->assertNotFound();
});

test('event managers cannot access another organization event', function () {
    $otherOrganization = Organization::factory()->create();
    $otherOwner = User::factory()->for($otherOrganization)->state([
        'organization_role' => 'owner',
        'organization_permissions' => Organization::PERMISSIONS,
    ])->create();

    $this->actingAs($otherOwner)
        ->put(route('events.update', $this->event), [
            'title' => 'Unauthorized update',
            'description' => null,
            'venue' => null,
            'starts_at' => '2027-05-21T14:30',
            'ends_at' => null,
            'capacity' => null,
            'timezone' => 'Asia/Manila',
            'visibility' => 'public',
        ])
        ->assertNotFound();

    expect($this->event->fresh()->title)->toBe('Community Gathering');
});

test('members without event management permission cannot edit events', function () {
    $member = User::factory()->for($this->user->organization)->create([
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);

    $this->actingAs($member)
        ->get(route('events.edit', $this->event))
        ->assertForbidden();

    $this->put(route('events.update', $this->event), [])
        ->assertForbidden();
});

test('event media and timezone validation reject invalid inputs', function () {
    Storage::fake('public');

    $this->actingAs($this->user)
        ->post(route('events.store'), [
            'event_type_id' => $this->eventType->id,
            'title' => 'Invalid event upload',
            'starts_at' => '2027-05-20T14:00',
            'timezone' => 'Not/A_Timezone',
            'visibility' => 'public',
            'gallery' => [
                UploadedFile::fake()->create('notes.txt', 1, 'text/plain'),
            ],
        ])
        ->assertSessionHasErrors(['timezone', 'gallery.0']);

    $this->assertDatabaseMissing('events', [
        'title' => 'Invalid event upload',
    ]);
    Storage::disk('public')->assertDirectoryEmpty('events');
});
