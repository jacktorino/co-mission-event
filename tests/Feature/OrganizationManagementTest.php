<?php

use App\Models\Department;
use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\Registration;
use App\Models\User;
use App\Notifications\OrganizationInvitationNotification;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

test('users without an organization are redirected to the setup form', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertRedirect(route('organization.setup.show'));

    $this->get(route('organization.setup.show'))
        ->assertInertia(fn (Assert $page) => $page->component('organization/setup'));
});

test('creating an organization assigns its creator as owner', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('organization.setup.store'), ['name' => 'Northstar Events'])
        ->assertRedirect(route('dashboard'));

    $user->refresh();

    $this->assertDatabaseHas('organizations', [
        'id' => $user->organization_id,
        'name' => 'Northstar Events',
    ]);
    expect($user->organization_role)->toBe('owner');
    expect($user->organization_permissions)->toContain('manage_staff');
});

test('organization setup assigns existing events to the new organization', function () {
    $user = User::factory()->create();
    $category = EventCategory::create([
        'name' => 'Community',
        'slug' => 'community',
        'icon' => 'users',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Community gathering',
        'slug' => 'community-gathering',
        'template' => 'general',
    ]);
    $event = Event::create([
        'organizer_id' => $user->id,
        'event_type_id' => $eventType->id,
        'title' => 'Previously saved event',
        'slug' => 'previously-saved-event',
        'starts_at' => now()->addWeek(),
        'status' => 'draft',
    ]);

    $this->actingAs($user)
        ->post(route('organization.setup.store'), ['name' => 'Northstar Events'])
        ->assertRedirect(route('dashboard'));

    $this->assertDatabaseHas('events', [
        'id' => $event->id,
        'organization_id' => $user->fresh()->organization_id,
    ]);
});

test('organization members cannot create a second organization for their account', function () {
    $user = User::factory()->organizationOwner()->create();

    $this->actingAs($user)
        ->post(route('organization.setup.store'), ['name' => 'Another Organization'])
        ->assertRedirect(route('dashboard'));

    $this->assertDatabaseCount('organizations', 1);
});

test('members without profile permission cannot update organization branding', function () {
    $organization = Organization::factory()->create();
    $member = User::factory()->for($organization)->create([
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);

    $this->actingAs($member)
        ->patch(route('organization.update'), [
            'name' => 'Changed Name',
            'primary_color' => '#000000',
        ])
        ->assertForbidden();

    $this->assertDatabaseHas('organizations', [
        'id' => $organization->id,
        'name' => $organization->name,
    ]);
});

test('members without event management permission cannot create events', function () {
    $organization = Organization::factory()->create();
    $member = User::factory()->for($organization)->create([
        'organization_role' => 'member',
        'organization_permissions' => ['view_events'],
    ]);

    $this->actingAs($member)
        ->post(route('events.store'), [])
        ->assertForbidden();

    $this->assertDatabaseCount('events', 0);
});

test('organization managers cannot edit another organization department', function () {
    $owner = User::factory()->organizationOwner()->create();
    $otherOrganization = Organization::factory()->create();
    $department = Department::factory()
        ->for($otherOrganization)
        ->create(['name' => 'External team']);

    $this->actingAs($owner)
        ->patch(route('organization.departments.update', $department), [
            'name' => 'Changed team',
        ])
        ->assertNotFound();

    $this->assertDatabaseHas('departments', [
        'id' => $department->id,
        'name' => 'External team',
    ]);
});

test('staff invitations are persisted and sent by email', function () {
    Notification::fake();
    $owner = User::factory()->organizationOwner()->create();

    $this->actingAs($owner)
        ->post(route('organization.staff.invite'), [
            'email' => 'new.staff@example.com',
            'role' => 'member',
            'permissions' => ['view_events'],
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('organization_invitations', [
        'organization_id' => $owner->organization_id,
        'email' => 'new.staff@example.com',
        'role' => 'member',
        'accepted_at' => null,
    ]);
    Notification::assertSentOnDemand(OrganizationInvitationNotification::class);
});

test('invited staff can accept an invitation only with the invited account', function () {
    $organization = Organization::factory()->create();
    $owner = User::factory()->for($organization)->state([
        'organization_role' => 'owner',
        'organization_permissions' => Organization::PERMISSIONS,
    ])->create();
    $invitee = User::factory()->create(['email' => 'new.staff@example.com']);
    $token = str_repeat('a', 64);
    $invitation = OrganizationInvitation::factory()->create([
        'organization_id' => $organization->id,
        'invited_by' => $owner->id,
        'email' => $invitee->email,
        'token_hash' => hash('sha256', $token),
        'permissions' => ['view_events'],
        'expires_at' => now()->addDay(),
    ]);

    $this->actingAs($invitee)
        ->get(route('organization.invitations.show', $token))
        ->assertInertia(fn (Assert $page) => $page
            ->component('organization/accept-invitation')
            ->where('organizationName', $organization->name)
            ->where('email', $invitee->email),
        );

    $this->post(route('organization.invitations.accept', $token))
        ->assertRedirect(route('dashboard'));

    $invitee->refresh();
    $invitation->refresh();

    expect($invitee->organization_id)->toBe($organization->id);
    expect($invitee->organization_permissions)->toBe(['view_events']);
    expect($invitation->accepted_at)->not->toBeNull();

    $this->post(route('organization.invitations.accept', $token))
        ->assertNotFound();
});

test('an invitation cannot be viewed by a different email account', function () {
    $organization = Organization::factory()->create();
    $owner = User::factory()->for($organization)->state([
        'organization_role' => 'owner',
        'organization_permissions' => Organization::PERMISSIONS,
    ])->create();
    $wrongUser = User::factory()->create(['email' => 'different.user@example.com']);
    $token = str_repeat('b', 64);

    OrganizationInvitation::factory()->create([
        'organization_id' => $organization->id,
        'invited_by' => $owner->id,
        'email' => 'new.staff@example.com',
        'token_hash' => hash('sha256', $token),
        'expires_at' => now()->addDay(),
    ]);

    $this->actingAs($wrongUser)
        ->get(route('organization.invitations.show', $token))
        ->assertForbidden();
});

test('my events lists events only from the signed-in user organization', function () {
    $owner = User::factory()->organizationOwner()->create();
    $otherOwner = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Community',
        'slug' => 'community',
        'icon' => 'users',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Community gathering',
        'slug' => 'community-gathering',
        'template' => 'general',
    ]);

    Event::create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'My organization event',
        'slug' => 'my-organization-event',
        'starts_at' => now()->addWeek(),
        'status' => 'draft',
    ]);
    Event::create([
        'organizer_id' => $otherOwner->id,
        'organization_id' => $otherOwner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Other organization event',
        'slug' => 'other-organization-event',
        'starts_at' => now()->addWeek(),
        'status' => 'draft',
    ]);

    $this->actingAs($owner)
        ->get(route('my-events'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('my-events')
            ->where('events.data.0.title', 'My organization event')
            ->missing('events.data.1'),
        );
});

test('organization analytics excludes events and registrations from other organizations', function () {
    $owner = User::factory()->organizationOwner()->create();
    $otherOwner = User::factory()->organizationOwner()->create();
    $category = EventCategory::create([
        'name' => 'Analytics',
        'slug' => 'analytics',
        'icon' => 'chart',
        'color' => '#15803d',
        'sort_order' => 1,
        'is_active' => true,
    ]);
    $eventType = EventType::create([
        'category_id' => $category->id,
        'name' => 'Analytics event',
        'slug' => 'analytics-event',
        'template' => 'general',
    ]);

    $event = Event::create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Organization event',
        'slug' => 'organization-event',
        'starts_at' => now()->addWeek(),
        'status' => 'published',
    ]);
    $otherEvent = Event::create([
        'organizer_id' => $otherOwner->id,
        'organization_id' => $otherOwner->organization_id,
        'event_type_id' => $eventType->id,
        'title' => 'Other event',
        'slug' => 'other-event',
        'starts_at' => now()->addWeek(),
        'status' => 'published',
    ]);
    $registration = new Registration;
    $registration->forceFill([
        'event_id' => $event->id,
        'user_id' => $owner->id,
        'qr_token' => str_repeat('c', 48),
        'checked_in_at' => now(),
    ])->save();
    $otherRegistration = new Registration;
    $otherRegistration->forceFill([
        'event_id' => $otherEvent->id,
        'user_id' => $otherOwner->id,
        'qr_token' => str_repeat('d', 48),
    ])->save();

    $this->actingAs($owner)
        ->get(route('organization.analytics'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('organization/analytics')
            ->where('summary.events', 1)
            ->where('summary.publishedEvents', 1)
            ->where('summary.registrations', 1)
            ->where('summary.checkedIn', 1)
            ->where('recentEvents.0.id', $event->id)
            ->missing('recentEvents.1'),
        );
});
