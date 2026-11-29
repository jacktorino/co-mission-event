<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Log;

class DemoAccountsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            Log::warning('Demo role accounts are only seeded in local and testing environments.');

            return;
        }

        $organization = Organization::query()->firstOrCreate(
            ['slug' => 'demo-organization'],
            ['name' => 'Demo Organization'],
        );

        $platformAdmin = $this->seedAccount(
            'Platform Admin',
            'platform-admin@example.test',
            null,
            'member',
            null,
            true,
        );

        $this->seedAccount(
            'Organization Owner',
            'organization-owner@example.test',
            $organization->id,
            'owner',
            Organization::PERMISSIONS,
        );

        $this->seedAccount(
            'Organization Admin',
            'organization-admin@example.test',
            $organization->id,
            'admin',
            Organization::PERMISSIONS,
        );

        $this->seedAccount(
            'Organization Member',
            'organization-member@example.test',
            $organization->id,
            'member',
            ['view_events'],
        );

        $eventOrganizer = $this->seedAccount(
            'Event Organizer',
            'event-organizer@example.test',
        );

        $eventStaff = $this->seedAccount(
            'Event Staff',
            'event-staff@example.test',
        );

        $eventType = EventType::query()->where('template', 'general')->first();

        if ($eventType === null) {
            $this->call(EventCategorySeeder::class);
            $eventType = EventType::query()->where('template', 'general')->firstOrFail();
        }

        $startsAt = now()->addMonth();

        $event = Event::query()->firstOrCreate(
            ['slug' => 'demo-event-roles'],
            [
                'organizer_id' => $platformAdmin->id,
                'event_type_id' => $eventType->id,
                'title' => 'Demo Event Roles',
                'description' => 'An example event for testing event-level account roles.',
                'venue' => 'Demo Venue',
                'starts_at' => $startsAt,
                'ends_at' => (clone $startsAt)->addHours(2),
                'capacity' => 100,
                'timezone' => 'Asia/Manila',
                'visibility' => 'public',
                'status' => 'published',
                'registration_requires_approval' => false,
                'registration_questions' => [],
            ],
        );

        $event->users()->syncWithoutDetaching([
            $eventOrganizer->id => ['role' => 'organizer'],
            $eventStaff->id => ['role' => 'staff'],
        ]);
    }

    /**
     * Create or refresh one development account.
     *
     * @param  array<int, string>|null  $permissions
     */
    private function seedAccount(
        string $name,
        string $email,
        ?int $organizationId = null,
        string $organizationRole = 'member',
        ?array $permissions = null,
        bool $isPlatformAdmin = false,
    ): User {
        $user = User::query()->firstOrNew(['email' => $email]);
        $user->forceFill([
            'name' => $name,
            'email_verified_at' => now(),
            'password' => 'password',
            'organization_id' => $organizationId,
            'organization_role' => $organizationRole,
            'organization_permissions' => $permissions,
            'is_platform_admin' => $isPlatformAdmin,
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ]);
        $user->save();

        return $user;
    }
}
