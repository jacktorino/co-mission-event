<?php

use App\Models\Checkin;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

test('platform administrators can view a safe paginated user list and permission options', function () {
    $admin = User::factory()->create([
        'name' => 'Admin User',
        'is_platform_admin' => true,
    ]);
    $member = User::factory()->create([
        'name' => 'Member User',
        'email' => 'member@example.test',
    ]);

    $this->actingAs($admin)
        ->get(route('platform.users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('platform/users')
            ->where('users.data.0.email', $admin->email)
            ->where('users.data.1.email', $member->email)
            ->where('users.data.0.can_permanently_delete', false)
            ->where('users.data.1.can_permanently_delete', true)
            ->missing('users.data.0.password')
            ->where('availablePermissions', Organization::PERMISSIONS),
        );
});

test('guests and non-platform users cannot access platform user management', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $member = User::factory()->create();

    $this->get(route('platform.users.index'))
        ->assertRedirect(route('login'));

    $this->actingAs($member)
        ->get(route('platform.users.index'))
        ->assertForbidden();

    $this->actingAs($member)
        ->post(route('platform.users.store'), [])
        ->assertForbidden();

    $this->actingAs($member)
        ->delete(route('platform.users.force-destroy', $admin))
        ->assertForbidden();

    $this->assertModelExists($admin);
    $this->assertModelExists($member);
});

test('platform administrators without an organization are sent to user management', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertRedirect(route('platform.users.index'));
});

test('platform administrators can create users with organization permissions', function () {
    Notification::fake();
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $organization = Organization::factory()->create();

    $this->actingAs($admin)
        ->post(route('platform.users.store'), [
            'name' => 'New Member',
            'email' => 'new.member@example.test',
            'password' => 'secure-password',
            'password_confirmation' => 'secure-password',
            'organization_id' => $organization->id,
            'organization_role' => 'member',
            'organization_permissions' => ['view_events', 'manage_schedule'],
            'is_platform_admin' => false,
        ])
        ->assertRedirect();

    $user = User::query()->where('email', 'new.member@example.test')->firstOrFail();

    expect($user->organization_id)->toBe($organization->id)
        ->and($user->organization_role)->toBe('member')
        ->and($user->organization_permissions)->toBe(['view_events', 'manage_schedule'])
        ->and($user->email_verified_at)->toBeNull()
        ->and(Hash::check('secure-password', $user->password))->toBeTrue();

    Notification::assertSentTo($user, VerifyEmail::class);
});

test('platform administrators can update permissions and reverify a changed email', function () {
    Notification::fake();
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $organization = Organization::factory()->create();
    $user = User::factory()->for($organization)->create([
        'email' => 'old.member@example.test',
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);

    $this->actingAs($admin)
        ->patch(route('platform.users.update', $user), [
            'name' => $user->name,
            'email' => 'updated.member@example.test',
            'password' => '',
            'password_confirmation' => '',
            'organization_id' => $organization->id,
            'organization_role' => 'member',
            'organization_permissions' => ['manage_staff'],
            'is_platform_admin' => false,
        ])
        ->assertRedirect();

    $user->refresh();

    expect($user->email)->toBe('updated.member@example.test')
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->organization_role)->toBe('member')
        ->and($user->organization_permissions)->toBe(['manage_staff']);

    Notification::assertSentTo($user, VerifyEmail::class);
});

test('organization administrators receive all organization permissions', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $organization = Organization::factory()->create();

    $this->actingAs($admin)
        ->post(route('platform.users.store'), [
            'name' => 'Organization Admin',
            'email' => 'organization.admin@example.test',
            'password' => 'secure-password',
            'password_confirmation' => 'secure-password',
            'organization_id' => $organization->id,
            'organization_role' => 'admin',
            'organization_permissions' => [],
            'is_platform_admin' => false,
        ])
        ->assertRedirect();

    $user = User::query()->where('email', 'organization.admin@example.test')->firstOrFail();

    expect($user->organization_permissions)->toBe(Organization::PERMISSIONS);
});

test('platform administrators can deactivate and reactivate users without deleting their history', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $event = Event::factory()->create();
    $user = User::factory()->create(['name' => 'Historical User']);
    $registration = Registration::factory()
        ->for($event)
        ->create(['user_id' => $user->id]);

    $this->actingAs($admin)
        ->delete(route('platform.users.destroy', $user))
        ->assertRedirect();

    $this->assertSoftDeleted($user);
    $this->assertModelExists($registration);
    expect(
        Registration::query()->with('user')->findOrFail($registration->id)->user?->name,
    )->toBe('Historical User');

    $this->post(route('platform.users.restore', $user->id))
        ->assertRedirect();

    $this->assertModelExists($user->fresh());
    expect($user->fresh()->deleted_at)->toBeNull();
});

test('platform administrators can permanently delete users and linked records', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $organization = Organization::factory()->create();
    $user = User::factory()->for($organization)->create([
        'organization_role' => 'member',
    ]);
    $attendee = User::factory()->create();
    $organizedEvent = Event::factory()->create(['organizer_id' => $user->id]);
    $organizedRegistration = Registration::factory()
        ->for($organizedEvent)
        ->create(['user_id' => $attendee->id]);
    $otherEvent = Event::factory()->create();
    $userRegistration = Registration::factory()
        ->for($otherEvent)
        ->create(['user_id' => $user->id]);
    $otherRegistration = Registration::factory()
        ->for($otherEvent)
        ->create(['user_id' => $attendee->id]);
    $checkin = Checkin::query()->create([
        'registration_id' => $otherRegistration->id,
        'scanned_by' => $user->id,
        'scanned_at' => now(),
    ]);

    $this->actingAs($admin)
        ->delete(route('platform.users.force-destroy', $user->id))
        ->assertRedirect();

    $this->assertDatabaseMissing('users', ['id' => $user->id]);
    $this->assertDatabaseMissing('events', ['id' => $organizedEvent->id]);
    $this->assertDatabaseMissing('registrations', ['id' => $organizedRegistration->id]);
    $this->assertDatabaseMissing('registrations', ['id' => $userRegistration->id]);
    $this->assertDatabaseHas('registrations', ['id' => $otherRegistration->id]);
    $this->assertDatabaseMissing('checkins', ['id' => $checkin->id]);
});

test('platform administrators cannot deactivate themselves or revoke their own access', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $this->actingAs($admin);

    $this->delete(route('platform.users.destroy', $admin))
        ->assertSessionHasErrors('user');

    $this->delete(route('platform.users.force-destroy', $admin))
        ->assertSessionHasErrors('user');

    $this->patch(route('platform.users.update', $admin), [
        'name' => $admin->name,
        'email' => $admin->email,
        'password' => '',
        'password_confirmation' => '',
        'organization_id' => null,
        'organization_role' => 'member',
        'organization_permissions' => [],
        'is_platform_admin' => false,
    ])->assertSessionHasErrors('is_platform_admin');

    $this->assertModelExists($admin);
    expect($admin->fresh()->isPlatformAdmin())->toBeTrue();
});

test('platform administrators cannot deactivate the only organization owner', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $organization = Organization::factory()->create();
    $owner = User::factory()->for($organization)->create([
        'organization_role' => 'owner',
    ]);

    $this->actingAs($admin)
        ->delete(route('platform.users.destroy', $owner))
        ->assertSessionHasErrors('organization_role');

    $this->delete(route('platform.users.force-destroy', $owner))
        ->assertSessionHasErrors('organization_role');

    $this->assertModelExists($owner);
    expect($owner->fresh()->organization_role)->toBe('owner');
});

test('platform user permissions reject values outside the supported permission list', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);
    $organization = Organization::factory()->create();

    $this->actingAs($admin)
        ->post(route('platform.users.store'), [
            'name' => 'Invalid Permission User',
            'email' => 'invalid.permission@example.test',
            'password' => 'secure-password',
            'password_confirmation' => 'secure-password',
            'organization_id' => $organization->id,
            'organization_role' => 'member',
            'organization_permissions' => ['manage_everything'],
            'is_platform_admin' => false,
        ])
        ->assertSessionHasErrors('organization_permissions.0');

    $this->assertDatabaseMissing('users', [
        'email' => 'invalid.permission@example.test',
    ]);
});
