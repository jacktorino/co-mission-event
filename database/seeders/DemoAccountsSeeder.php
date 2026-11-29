<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\EventType;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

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

        $conferenceOrganizer = $this->seedAccount(
            'Jack Torino',
            'jack_torino@uv.edu.ph',
        );
        $conferenceStaff = collect(range(1, 4))
            ->mapWithKeys(fn (int $staffNumber): array => [
                $this->seedAccount(
                    "Business Conference Staff {$staffNumber}",
                    sprintf('business-conference-staff-%02d@example.test', $staffNumber),
                )->id => ['role' => 'staff'],
            ]);

        $conferenceEventType = EventType::query()
            ->where('name', 'Business Conferences')
            ->where('template', 'conference')
            ->first();

        if ($conferenceEventType === null) {
            $this->call(EventCategorySeeder::class);
            $conferenceEventType = EventType::query()
                ->where('name', 'Business Conferences')
                ->where('template', 'conference')
                ->firstOrFail();
        }

        $conferenceStartsAt = now('UTC')->addMinutes(30)->startOfMinute();
        $conference = Event::query()->updateOrCreate(
            ['slug' => 'demo-business-conference'],
            [
                'organizer_id' => $conferenceOrganizer->id,
                'event_type_id' => $conferenceEventType->id,
                'title' => 'Business Forward 2026: Strategy, Innovation & Growth',
                'description' => 'A full-day business conference bringing together local founders, business leaders, and emerging professionals to share practical ideas on strategy, innovation, and sustainable growth.',
                'venue' => 'University of the Visayas Conference Center, Cebu City',
                'starts_at' => $conferenceStartsAt,
                'ends_at' => $conferenceStartsAt->copy()->addHours(8),
                'capacity' => 150,
                'timezone' => 'Asia/Manila',
                'visibility' => 'public',
                'status' => 'published',
                'registration_requires_approval' => false,
                'registration_questions' => [],
            ],
        );

        $conference->users()->sync(
            [$conferenceOrganizer->id => ['role' => 'organizer']]
                + $conferenceStaff->all(),
        );

        $attendees = [
            ['Ava Santos', 'ava.santos@example.test'],
            ['Liam Reyes', 'liam.reyes@example.test'],
            ['Mia Cruz', 'mia.cruz@example.test'],
            ['Noah Garcia', 'noah.garcia@example.test'],
            ['Isla Mendoza', 'isla.mendoza@example.test'],
            ['Ethan Flores', 'ethan.flores@example.test'],
            ['Sofia Ramos', 'sofia.ramos@example.test'],
            ['Lucas Castillo', 'lucas.castillo@example.test'],
            ['Amara Villanueva', 'amara.villanueva@example.test'],
            ['Kai Navarro', 'kai.navarro@example.test'],
        ];

        foreach ($attendees as [$name, $email]) {
            Registration::query()->firstOrCreate(
                [
                    'event_id' => $conference->id,
                    'email' => $email,
                ],
                [
                    'name' => $name,
                    'status' => 'confirmed',
                    'qr_token' => Str::random(48),
                    'management_token_hash' => hash('sha256', Str::random(64)),
                    'answers' => [],
                    'registered_at' => now(),
                    'history' => [[
                        'status' => 'confirmed',
                        'changed_at' => now()->toIso8601String(),
                        'note' => 'Demo conference registration.',
                    ]],
                ],
            );
        }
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
