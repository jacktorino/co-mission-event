<?php

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use App\Models\Speaker;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

function fakeSpeakerPhoto(string $name): UploadedFile
{
    $contents = base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lVQAAAAASUVORK5CYII=',
        true,
    );

    if (! is_string($contents)) {
        throw new RuntimeException('The test image fixture could not be decoded.');
    }

    return UploadedFile::fake()->createWithContent($name, $contents);
}

/**
 * @return array{event: Event, owner: User}
 */
function makeSpeakerManagementEvent(): array
{
    $owner = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Speaker Events',
        'slug' => 'speaker-events',
        'icon' => 'calendar',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Conference',
        'slug' => 'speaker-conference',
        'template' => 'general',
    ]);
    $event = Event::create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Speaker Conference',
        'slug' => 'speaker-conference',
        'starts_at' => Carbon::parse('2026-12-01 09:00', 'Asia/Manila')->utc(),
        'ends_at' => Carbon::parse('2026-12-01 18:00', 'Asia/Manila')->utc(),
        'capacity' => null,
        'timezone' => 'Asia/Manila',
        'visibility' => 'public',
        'status' => 'published',
        'registration_requires_approval' => false,
        'registration_questions' => [],
    ]);

    return ['event' => $event, 'owner' => $owner];
}

test('organization owners create, update and delete speaker profiles and photographs', function () {
    ['owner' => $owner] = makeSpeakerManagementEvent();
    Storage::fake('public');

    $this->actingAs($owner)
        ->post(route('organization.speakers.store'), [
            'name' => 'Dr. Ada Lovelace',
            'affiliation' => 'Analytical Engines',
            'biography' => 'A mathematician and writer.',
            'photo' => fakeSpeakerPhoto('ada.png'),
        ])
        ->assertRedirect();

    $speaker = Speaker::query()->where('name', 'Dr. Ada Lovelace')->firstOrFail();
    $oldPhotoPath = $speaker->photo_path;

    expect($speaker->organization_id)->toBe($owner->organization_id)
        ->and($speaker->affiliation)->toBe('Analytical Engines')
        ->and($oldPhotoPath)->not->toBeNull();
    Storage::disk('public')->assertExists($oldPhotoPath);

    $this->actingAs($owner)
        ->put(route('organization.speakers.update', $speaker), [
            'name' => 'Ada Lovelace',
            'affiliation' => 'UV',
            'biography' => 'Updated biography.',
            'photo' => fakeSpeakerPhoto('ada-updated.png'),
        ])
        ->assertRedirect();

    $speaker->refresh();

    expect($speaker->name)->toBe('Ada Lovelace')
        ->and($speaker->affiliation)->toBe('UV')
        ->and($speaker->biography)->toBe('Updated biography.')
        ->and($speaker->photo_path)->not->toBe($oldPhotoPath);
    Storage::disk('public')->assertMissing($oldPhotoPath);
    Storage::disk('public')->assertExists($speaker->photo_path);

    $currentPhotoPath = $speaker->photo_path
        ?? throw new RuntimeException('The updated speaker photo path was not saved.');

    $this->actingAs($owner)
        ->delete(route('organization.speakers.destroy', $speaker))
        ->assertRedirect();

    $this->assertModelMissing($speaker);
    Storage::disk('public')->assertMissing($currentPhotoPath);
});

test('speaker profiles cannot be deleted while assigned to a session', function () {
    ['event' => $event, 'owner' => $owner] = makeSpeakerManagementEvent();
    $speaker = Speaker::factory()->for($owner->organization)->create();
    $session = $event->eventSessions()->create([
        'title' => 'Opening keynote',
        'description' => 'Presentation abstract.',
        'day_date' => '2026-12-01',
        'starts_at' => Carbon::parse('2026-12-01 10:00', $event->timezone)->utc(),
        'ends_at' => Carbon::parse('2026-12-01 11:00', $event->timezone)->utc(),
        'sort_order' => 0,
    ]);
    $session->presenters()->attach($speaker->id);

    $this->actingAs($owner)
        ->delete(route('organization.speakers.destroy', $speaker))
        ->assertSessionHasErrors([
            'speaker' => 'Unassign this speaker from all sessions before deleting the profile.',
        ]);

    $this->assertModelExists($speaker);
});

test('organizations cannot edit another organization speaker profile', function () {
    ['owner' => $owner] = makeSpeakerManagementEvent();
    $otherOwner = User::factory()->organizationOwner()->create();
    $speaker = Speaker::factory()->for($owner->organization)->create();

    $this->actingAs($otherOwner)
        ->put(route('organization.speakers.update', $speaker), [
            'name' => 'Changed name',
            'affiliation' => null,
            'biography' => null,
        ])
        ->assertNotFound();

    expect($speaker->fresh()->name)->not->toBe('Changed name');
});

test('speaker profile photographs must be valid images', function () {
    ['owner' => $owner] = makeSpeakerManagementEvent();

    $this->actingAs($owner)
        ->post(route('organization.speakers.store'), [
            'name' => 'Invalid Photo Speaker',
            'photo' => UploadedFile::fake()->create('speaker.pdf', 12, 'application/pdf'),
        ])
        ->assertSessionHasErrors('photo');

    $this->assertDatabaseMissing('speakers', [
        'name' => 'Invalid Photo Speaker',
        'organization_id' => $owner->organization_id,
    ]);
});

test('organization members without event management permission cannot manage speakers', function () {
    ['owner' => $owner] = makeSpeakerManagementEvent();
    $member = User::factory()
        ->for($owner->organization)
        ->create([
            'organization_role' => 'staff',
            'organization_permissions' => ['view_events'],
        ]);

    $this->actingAs($member)
        ->post(route('organization.speakers.store'), ['name' => 'Blocked Speaker'])
        ->assertForbidden();

    $this->assertDatabaseMissing('speakers', [
        'name' => 'Blocked Speaker',
        'organization_id' => $owner->organization_id,
    ]);
});
