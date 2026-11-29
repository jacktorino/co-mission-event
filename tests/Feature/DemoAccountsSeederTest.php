<?php

use App\Models\Event;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoAccountsSeeder;
use Illuminate\Support\Facades\Hash;

test('database seeder creates all demo roles and can be rerun safely', function () {
    $this->seed(DatabaseSeeder::class);
    $this->seed(DemoAccountsSeeder::class);

    $this->assertDatabaseCount('users', 11);

    $platformAdmin = User::query()->where('email', 'platform-admin@example.test')->firstOrFail();
    $owner = User::query()->where('email', 'organization-owner@example.test')->firstOrFail();
    $admin = User::query()->where('email', 'organization-admin@example.test')->firstOrFail();
    $member = User::query()->where('email', 'organization-member@example.test')->firstOrFail();
    $eventOrganizer = User::query()->where('email', 'event-organizer@example.test')->firstOrFail();
    $eventStaff = User::query()->where('email', 'event-staff@example.test')->firstOrFail();

    expect($platformAdmin->isPlatformAdmin())->toBeTrue()
        ->and($owner->organization_role)->toBe('owner')
        ->and($admin->organization_role)->toBe('admin')
        ->and($member->hasOrganizationPermission('view_events'))->toBeTrue()
        ->and($member->hasOrganizationPermission('manage_events'))->toBeFalse()
        ->and(Hash::check('password', $platformAdmin->password))->toBeTrue();

    $event = Event::query()->where('slug', 'demo-event-roles')->firstOrFail();

    $this->assertDatabaseHas('event_user', [
        'event_id' => $event->id,
        'user_id' => $eventOrganizer->id,
        'role' => 'organizer',
    ]);
    $this->assertDatabaseHas('event_user', [
        'event_id' => $event->id,
        'user_id' => $eventStaff->id,
        'role' => 'staff',
    ]);

    expect($eventOrganizer->canManageEvent($event, 'manage_schedule'))->toBeTrue()
        ->and($eventStaff->canManageEvent($event, 'manage_checkins'))->toBeTrue()
        ->and($eventStaff->canManageEvent($event, 'manage_schedule'))->toBeFalse();

    $conferenceOrganizer = User::query()
        ->where('email', 'jack_torino@uv.edu.ph')
        ->firstOrFail();
    $conference = Event::query()
        ->where('slug', 'demo-business-conference')
        ->firstOrFail();
    $conferenceStaff = User::query()
        ->where('email', 'like', 'business-conference-staff-%@example.test')
        ->get();

    expect($conference->status)
        ->toBe('published')
        ->and($conference->organizer_id)
        ->toBe($conferenceOrganizer->id)
        ->and($conference->starts_at->isFuture())
        ->toBeTrue()
        ->and($conference->registrations()->count())
        ->toBe(10)
        ->and($conferenceStaff)
        ->toHaveCount(4);

    $this->assertDatabaseHas('event_user', [
        'event_id' => $conference->id,
        'user_id' => $conferenceOrganizer->id,
        'role' => 'organizer',
    ]);

    foreach ($conferenceStaff as $staffMember) {
        $this->assertDatabaseHas('event_user', [
            'event_id' => $conference->id,
            'user_id' => $staffMember->id,
            'role' => 'staff',
        ]);
    }
});

test('demo accounts are not seeded outside local and testing environments', function () {
    $this->app->detectEnvironment(fn (): string => 'production');

    app(DemoAccountsSeeder::class)->run();

    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('events', 0);
});
