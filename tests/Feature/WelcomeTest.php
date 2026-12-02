<?php

use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;

test('example', function () {
    $response = $this->get('/');

    $response->assertStatus(200);
});

test('published events with missing banners use their category image', function () {
    Storage::fake('public');
    $category = EventCategory::factory()->create([
        'image' => '/images/categories/community-and-charity.jpg',
    ]);
    $eventType = EventType::factory()->for($category)->create();

    Event::factory()->create([
        'event_type_id' => $eventType->id,
        'banner_path' => 'events/banners/missing.webp',
    ]);

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('publishedEvents.0.banner_url', '/images/categories/community-and-charity.jpg'),
        );
});
