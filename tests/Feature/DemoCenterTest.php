<?php

use App\Models\DemoDataset;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

test('only platform administrators can access the demo center', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $member = User::factory()->create();

    $this->actingAs($admin)
        ->get(route('platform.demo-center.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('platform/demo-center')
            ->where('stats.events', 0));

    $this->actingAs($member)
        ->get(route('platform.demo-center.index'))
        ->assertForbidden();
});

test('platform administrators can initialize the demo dataset idempotently', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);

    $this->actingAs($admin)->post(route('platform.demo-center.initialize'))->assertRedirect();
    $this->actingAs($admin)->post(route('platform.demo-center.initialize'))->assertRedirect();

    expect(DemoDataset::query()->where('key', 'hackathon-demo')->count())->toBe(1)
        ->and(DemoDataset::query()->firstOrFail()->status)->toBe('ready');

    $this->assertDatabaseCount('events', 2);
    $this->assertDatabaseCount('registrations', 6);
});

test('reset removes only the tracked demo records', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $realUser = User::factory()->create();

    $this->actingAs($admin)->post(route('platform.demo-center.initialize'));
    $this->actingAs($admin)->post(route('platform.demo-center.reset'));

    $this->assertModelExists($realUser);
    $this->assertDatabaseCount('events', 0);
    expect(DemoDataset::query()->firstOrFail()->status)->toBe('reset');
});

test('platform administrators can switch between predefined demo roles', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);

    $this->actingAs($admin)->post(route('platform.demo-center.initialize'));
    $this->actingAs($admin)
        ->post(route('platform.demo-center.role.switch'), ['role' => 'event_organizer'])
        ->assertRedirect(route('dashboard'));

    $this->actingAs($admin)
        ->get(route('platform.demo-center.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('demoMode.active', true)
            ->where('demoMode.role', 'event_organizer')
            ->where('demoMode.user.email', 'demo-organizer@example.test'));

    $this->actingAs($admin)
        ->post(route('platform.demo-center.role.exit'))
        ->assertRedirect();

    expect(session('demo_role'))->toBeNull();
});

test('demo role switching remains restricted to platform administrators', function () {
    $member = User::factory()->create();

    $this->actingAs($member)
        ->post(route('platform.demo-center.role.switch'), ['role' => 'event_staff'])
        ->assertForbidden();
});

test('a selected demo role is used on authenticated application pages', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);

    $this->actingAs($admin)->post(route('platform.demo-center.initialize'));
    $this->actingAs($admin)->post(route('platform.demo-center.role.switch'), ['role' => 'event_organizer']);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.email', 'demo-organizer@example.test')
            ->where('accountRole', 'member')
            ->where('demoMode.active', true));

    $this->post(route('platform.demo-center.role.exit'))->assertRedirect();
});

test('the attendee demo role opens the public registration landing page', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);

    $this->actingAs($admin)->post(route('platform.demo-center.initialize'));

    $this->actingAs($admin)
        ->post(route('platform.demo-center.role.switch'), ['role' => 'attendee'])
        ->assertRedirect(route('events.show', ['event' => 'demo-hackathon-2027']));

    $this->get(route('events.show', ['event' => 'demo-hackathon-2027']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('event.title', 'Hackathon 2027')
            ->where('event.ticket_types.0.name', 'Demo Pass'));
});
