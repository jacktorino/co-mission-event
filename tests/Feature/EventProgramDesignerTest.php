<?php

use App\Models\Event;
use App\Models\EventProgramDesign;
use App\Models\EventProgramVersion;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function programDesignDocument(): array
{
    return [
        'active_page_id' => 'page-1',
        'pages' => [[
            'id' => 'page-1',
            'name' => 'Page 1',
            'width' => 794,
            'height' => 1123,
            'background' => '#ffffff',
            'elements' => [[
                'id' => 'element-1',
                'type' => 'text',
                'x' => 72,
                'y' => 72,
                'width' => 360,
                'height' => 72,
                'rotation' => 0,
                'content' => ['text' => 'Opening keynote'],
                'style' => [
                    'color' => '#202124',
                    'fontSize' => 32,
                    'backgroundColor' => 'transparent',
                ],
            ]],
        ]],
    ];
}

test('event organizers can open, save, and reopen a visual program design', function () {
    $owner = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
    ]);

    $this->actingAs($owner)
        ->get(route('events.program-designer.edit', $event))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/program-designer')
            ->where('event.id', $event->id)
            ->where('design', null),
        );

    $document = programDesignDocument();

    $this->actingAs($owner)
        ->put(route('events.program-designer.update', $event), [
            'name' => 'Conference program',
            'page_size' => 'a4',
            'orientation' => 'portrait',
            'document' => $document,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('event_program_designs', [
        'event_id' => $event->id,
        'name' => 'Conference program',
    ]);

    $this->actingAs($owner)
        ->get(route('events.program-designer.edit', $event))
        ->assertInertia(fn (Assert $page) => $page
            ->where('design.name', 'Conference program')
            ->where('design.document.active_page_id', 'page-1')
            ->where('design.document.pages.0.elements.0.content.text', 'Opening keynote'),
        );
});

test('event staff without event feature permission cannot edit a program design', function () {
    $owner = User::factory()->organizationOwner()->create();
    $staff = User::factory()->create([
        'organization_id' => $owner->organization_id,
        'organization_role' => 'member',
        'organization_permissions' => [],
    ]);
    $event = Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
    ]);
    $event->users()->attach($staff, ['role' => 'staff', 'permissions' => []]);

    $this->actingAs($staff)
        ->get(route('events.program-designer.edit', $event))
        ->assertForbidden();

    expect(EventProgramDesign::query()->count())->toBe(0);
});

test('working edits do not change published versions and previous versions can be restored', function () {
    $owner = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'status' => 'published',
        'visibility' => 'public',
    ]);

    $document = programDesignDocument();
    $this->actingAs($owner)->put(route('events.program-designer.update', $event), [
        'name' => 'Conference program',
        'page_size' => 'a4',
        'orientation' => 'portrait',
        'document' => $document,
    ])->assertRedirect();

    $this->actingAs($owner)
        ->post(route('events.program-designer.publish', $event))
        ->assertRedirect();

    $workingDocument = $document;
    $workingDocument['pages'][0]['elements'][0]['content']['text'] = 'Updated keynote';
    $this->actingAs($owner)->put(route('events.program-designer.update', $event), [
        'name' => 'Conference program',
        'page_size' => 'a4',
        'orientation' => 'portrait',
        'document' => $workingDocument,
    ])->assertRedirect();

    $version = EventProgramVersion::query()->firstOrFail();
    expect($version->document['pages'][0]['elements'][0]['content']['text'])->toBe('Opening keynote');

    $this->get(route('events.show', $event->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('publishedProgram.version', 1)
            ->where('publishedProgram.document.pages.0.elements.0.content.text', 'Opening keynote'),
        );

    $this->actingAs($owner)
        ->post(route('events.program-designer.restore', [$event, $version]))
        ->assertRedirect();

    expect($event->fresh()->programDesign->document['pages'][0]['elements'][0]['content']['text'])->toBe('Opening keynote');
    expect($event->fresh()->programDesign->published_version_id)->toBe($version->id);

    $this->actingAs($owner)
        ->post(route('events.program-designer.unpublish', $event))
        ->assertRedirect();

    $this->get(route('events.show', $event->slug))
        ->assertInertia(fn (Assert $page) => $page->where('publishedProgram', null));

    expect(EventProgramVersion::query()->count())->toBe(1);
});
