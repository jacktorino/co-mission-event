<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Seeder;

class EventPlanSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $event = Event::query()->where('slug', 'demo-event-roles')->firstOrFail();
        $organizer = User::query()
            ->where('email', 'event-organizer@example.test')
            ->firstOrFail();
        $staff = User::query()
            ->where('email', 'event-staff@example.test')
            ->firstOrFail();

        foreach ([
            [
                'title' => 'Confirm venue and event schedule',
                'assigned_user_id' => $organizer->id,
                'sort_order' => 1,
            ],
            [
                'title' => 'Prepare registration and check-in',
                'assigned_user_id' => $staff->id,
                'sort_order' => 2,
            ],
            [
                'title' => 'Publish event announcement',
                'assigned_user_id' => $organizer->id,
                'sort_order' => 3,
            ],
        ] as $task) {
            $event->planTasks()->firstOrCreate(
                ['title' => $task['title']],
                [
                    'assigned_user_id' => $task['assigned_user_id'],
                    'sort_order' => $task['sort_order'],
                ],
            );
        }

        foreach ([
            ['title' => 'Event lead', 'user_id' => $organizer->id],
            ['title' => 'Check-in coordinator', 'user_id' => $staff->id],
        ] as $role) {
            $event->planRoles()->firstOrCreate(
                ['title' => $role['title']],
                ['user_id' => $role['user_id']],
            );
        }
    }
}
