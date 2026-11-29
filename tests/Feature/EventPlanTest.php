<?php

use App\Models\Event;
use App\Models\EventPlanRole;
use App\Models\EventPlanTask;
use App\Models\User;
use Database\Seeders\EventPlanSeeder;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @return array{owner: User, event: Event, staff: User}
 */
function makeEventPlanEvent(): array
{
    $owner = User::factory()->organizationOwner()->create();
    $event = Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
    ]);
    $staff = User::factory()->create([
        'organization_id' => $owner->organization_id,
        'organization_role' => 'member',
        'organization_permissions' => [],
    ]);
    $event->users()->attach($staff, ['role' => 'staff']);

    return compact('owner', 'event', 'staff');
}

test('event organizers can view the plan with task and role assignments', function () {
    ['owner' => $owner, 'event' => $event, 'staff' => $staff] = makeEventPlanEvent();
    $event->planTasks()->create([
        'title' => 'Confirm the venue',
        'assigned_user_id' => $staff->id,
        'sort_order' => 1,
    ]);
    $event->planRoles()->create([
        'title' => 'Venue coordinator',
        'user_id' => $staff->id,
    ]);

    $this->actingAs($owner)
        ->get(route('events.plan.index', $event))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/plan')
            ->where('event.title', $event->title)
            ->where('tasks.0.title', 'Confirm the venue')
            ->where('tasks.0.assignee.name', $staff->name)
            ->where('roles.0.title', 'Venue coordinator')
            ->where('roles.0.assignee.name', $staff->name)
            ->has('staff', 2),
        );
});

test('event organizers can create update and remove checklist tasks', function () {
    ['owner' => $owner, 'event' => $event, 'staff' => $staff] = makeEventPlanEvent();

    $this->actingAs($owner)
        ->post(route('events.plan.tasks.store', $event), [
            'title' => 'Confirm the venue',
            'assigned_user_id' => $staff->id,
        ])
        ->assertRedirect();

    $task = $event->planTasks()->firstOrFail();
    $this->assertDatabaseHas('event_plan_tasks', [
        'id' => $task->id,
        'title' => 'Confirm the venue',
        'assigned_user_id' => $staff->id,
        'is_completed' => false,
    ]);

    $this->actingAs($owner)
        ->patch(route('events.plan.tasks.update', [$event, $task]), [
            'title' => 'Confirm the event venue',
            'is_completed' => true,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('event_plan_tasks', [
        'id' => $task->id,
        'title' => 'Confirm the event venue',
        'assigned_user_id' => $staff->id,
        'is_completed' => true,
    ]);

    $this->actingAs($owner)
        ->delete(route('events.plan.tasks.destroy', [$event, $task]))
        ->assertRedirect();

    $this->assertDatabaseMissing('event_plan_tasks', ['id' => $task->id]);
});

test('event organizers can create update and remove named event roles', function () {
    ['owner' => $owner, 'event' => $event, 'staff' => $staff] = makeEventPlanEvent();

    $this->actingAs($owner)
        ->post(route('events.plan.roles.store', $event), [
            'title' => 'Venue coordinator',
            'user_id' => $staff->id,
        ])
        ->assertRedirect();

    $role = $event->planRoles()->firstOrFail();
    $this->assertDatabaseHas('event_plan_roles', [
        'id' => $role->id,
        'title' => 'Venue coordinator',
        'user_id' => $staff->id,
    ]);

    $this->actingAs($owner)
        ->patch(route('events.plan.roles.update', [$event, $role]), [
            'title' => 'Venue lead',
            'user_id' => $owner->id,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('event_plan_roles', [
        'id' => $role->id,
        'title' => 'Venue lead',
        'user_id' => $owner->id,
    ]);

    $this->actingAs($owner)
        ->delete(route('events.plan.roles.destroy', [$event, $role]))
        ->assertRedirect();

    $this->assertDatabaseMissing('event_plan_roles', ['id' => $role->id]);
});

test('event organizers cannot assign plan items to users outside the event team', function () {
    ['owner' => $owner, 'event' => $event] = makeEventPlanEvent();
    $otherOwner = User::factory()->organizationOwner()->create();
    $outsideStaff = User::factory()->create([
        'organization_id' => $otherOwner->organization_id,
    ]);

    $this->actingAs($owner)
        ->post(route('events.plan.tasks.store', $event), [
            'title' => 'Prepare the venue',
            'assigned_user_id' => $outsideStaff->id,
        ])
        ->assertSessionHasErrors('assigned_user_id');

    $this->assertDatabaseMissing('event_plan_tasks', [
        'event_id' => $event->id,
        'title' => 'Prepare the venue',
    ]);

    $this->actingAs($owner)
        ->post(route('events.plan.roles.store', $event), [
            'title' => 'Venue lead',
            'user_id' => $outsideStaff->id,
        ])
        ->assertSessionHasErrors('user_id');

    $this->assertDatabaseMissing('event_plan_roles', [
        'event_id' => $event->id,
        'title' => 'Venue lead',
    ]);
});

test('event plan child records cannot be changed through another event', function () {
    ['owner' => $owner, 'event' => $event] = makeEventPlanEvent();
    $otherEvent = Event::factory()->create([
        'organizer_id' => $owner->id,
        'organization_id' => $owner->organization_id,
    ]);
    $task = EventPlanTask::factory()->for($otherEvent)->create([
        'title' => 'Private event task',
    ]);
    $role = EventPlanRole::factory()->for($otherEvent)->create([
        'title' => 'Private event role',
    ]);

    $this->actingAs($owner)
        ->patch(route('events.plan.tasks.update', [$event, $task]), [
            'is_completed' => true,
        ])
        ->assertNotFound();

    $this->actingAs($owner)
        ->patch(route('events.plan.roles.update', [$event, $role]), [
            'title' => 'Changed role',
        ])
        ->assertNotFound();

    $this->assertDatabaseHas('event_plan_tasks', [
        'id' => $task->id,
        'is_completed' => false,
    ]);
    $this->assertDatabaseHas('event_plan_roles', [
        'id' => $role->id,
        'title' => 'Private event role',
    ]);
});

test('removing event staff clears their plan task and role assignments', function () {
    ['owner' => $owner, 'event' => $event, 'staff' => $staff] = makeEventPlanEvent();
    $task = $event->planTasks()->create([
        'title' => 'Prepare check-in',
        'assigned_user_id' => $staff->id,
    ]);
    $role = $event->planRoles()->create([
        'title' => 'Check-in coordinator',
        'user_id' => $staff->id,
    ]);

    $this->actingAs($owner)
        ->delete(route('events.staff.destroy', [$event, $staff]))
        ->assertRedirect();

    $this->assertDatabaseHas('event_plan_tasks', [
        'id' => $task->id,
        'assigned_user_id' => null,
    ]);
    $this->assertDatabaseHas('event_plan_roles', [
        'id' => $role->id,
        'user_id' => null,
    ]);
    $this->assertDatabaseMissing('event_user', [
        'event_id' => $event->id,
        'user_id' => $staff->id,
    ]);
});

test('event staff without event management permission cannot view the plan', function () {
    ['event' => $event, 'staff' => $staff] = makeEventPlanEvent();

    $this->actingAs($staff)
        ->get(route('events.plan.index', $event))
        ->assertForbidden();
});

test('guests are redirected when they try to view an event plan', function () {
    ['event' => $event] = makeEventPlanEvent();

    $this->get(route('events.plan.index', $event))
        ->assertRedirect(route('login'));
});

test('event plan requires titles and prevents duplicate role names', function () {
    ['owner' => $owner, 'event' => $event] = makeEventPlanEvent();

    $this->actingAs($owner)
        ->post(route('events.plan.tasks.store', $event), [])
        ->assertSessionHasErrors('title');

    $this->actingAs($owner)
        ->post(route('events.plan.roles.store', $event), [])
        ->assertSessionHasErrors('title');

    $event->planRoles()->create(['title' => 'Event lead']);

    $this->actingAs($owner)
        ->post(route('events.plan.roles.store', $event), [
            'title' => 'Event lead',
        ])
        ->assertSessionHasErrors('title');

    $this->assertDatabaseCount('event_plan_roles', 1);
});

test('demo event plan seeder creates sample tasks and roles without duplicates', function () {
    $organizer = User::factory()->organizationOwner()->create([
        'email' => 'event-organizer@example.test',
    ]);
    $staff = User::factory()->create([
        'email' => 'event-staff@example.test',
        'organization_id' => $organizer->organization_id,
    ]);
    $event = Event::factory()->create([
        'organizer_id' => $organizer->id,
        'organization_id' => $organizer->organization_id,
        'slug' => 'demo-event-roles',
    ]);
    $event->users()->attach([
        $organizer->id => ['role' => 'organizer'],
        $staff->id => ['role' => 'staff'],
    ]);

    $this->seed(EventPlanSeeder::class);
    $this->seed(EventPlanSeeder::class);

    $this->assertDatabaseCount('event_plan_tasks', 3);
    $this->assertDatabaseCount('event_plan_roles', 2);
});
