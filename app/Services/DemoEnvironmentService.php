<?php

namespace App\Services;

use App\Models\DemoDataset;
use App\Models\Event;
use App\Models\EventCategory;
use App\Models\EventProgramDesign;
use App\Models\EventSession;
use App\Models\EventType;
use App\Models\NicaCategory;
use App\Models\NicaFaq;
use App\Models\Organization;
use App\Models\Registration;
use App\Models\Speaker;
use App\Models\TicketType;
use App\Models\User;
use App\Models\Venue;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoEnvironmentService
{
    public const DATASET_KEY = 'hackathon-demo';

    /**
     * @return array{
     *     dataset: array{id: int, name: string, status: string, initialized_at: string|null, reset_at: string|null}|null,
     *     stats: array{events: int, registrations: int, sessions: int, programs: int, faqs: int},
     *     roles: array<int, array{key: string, label: string, user_id: int|null}>
     * }
     */
    public function dashboard(): array
    {
        $dataset = DemoDataset::query()->where('key', self::DATASET_KEY)->first();
        $metadata = $dataset === null ? [] : ($dataset->metadata ?? []);
        $eventIds = array_values(array_filter(array_map('intval', $metadata['event_ids'] ?? [])));

        return [
            'dataset' => $dataset === null ? null : [
                'id' => $dataset->id,
                'name' => $dataset->name,
                'status' => $dataset->status,
                'initialized_at' => $dataset->initialized_at?->toIso8601String(),
                'reset_at' => $dataset->reset_at?->toIso8601String(),
            ],
            'stats' => [
                'events' => count($eventIds),
                'registrations' => Registration::query()->whereIn('event_id', $eventIds)->count(),
                'sessions' => EventSession::query()->whereIn('event_id', $eventIds)->count(),
                'programs' => EventProgramDesign::query()->whereIn('event_id', $eventIds)->count(),
                'faqs' => NicaFaq::query()->where('status', 'approved')->count(),
            ],
            'roles' => $this->roleDefinitions($metadata),
        ];
    }

    /** @return array<string, int> */
    public function roleUserIds(): array
    {
        $dataset = DemoDataset::query()->where('key', self::DATASET_KEY)->first();

        $metadata = $dataset === null ? [] : ($dataset->metadata ?? []);

        return array_map('intval', $metadata['role_user_ids'] ?? []);
    }

    public function attendeeEventSlug(): ?string
    {
        return Event::query()
            ->where('slug', 'demo-hackathon-2027')
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->value('slug');
    }

    public function initialize(User $actor): DemoDataset
    {
        return DB::transaction(function () use ($actor): DemoDataset {
            $dataset = DemoDataset::query()->lockForUpdate()->firstOrCreate(
                ['key' => self::DATASET_KEY],
                [
                    'name' => 'Hackathon demonstration environment',
                    'status' => 'ready',
                    'created_by' => $actor->id,
                ],
            );

            $organization = Organization::query()->updateOrCreate(
                ['slug' => 'hackathon-demo-university-of-the-visayas'],
                ['name' => 'University of the Visayas — Demo', 'primary_color' => '#7c3aed'],
            );

            $eventType = EventType::query()->where('template', 'general')->first()
                ?? EventType::query()->first();
            if ($eventType === null) {
                $category = EventCategory::query()->firstOrCreate(
                    ['slug' => 'demo-events'],
                    ['name' => 'Demo Events', 'icon' => 'Calendar', 'color' => '#7c3aed', 'sort_order' => 999],
                );
                $eventType = EventType::query()->create([
                    'category_id' => $category->id,
                    'name' => 'General Demo Event',
                    'slug' => 'general-demo-event',
                    'template' => 'general',
                ]);
            }
            $owner = $this->demoUser($organization, 'Demo Organization Owner', 'demo-owner@example.test', 'owner');
            $organizer = $this->demoUser($organization, 'Demo Event Organizer', 'demo-organizer@example.test', 'member');
            $staff = $this->demoUser($organization, 'Demo Event Staff', 'demo-staff@example.test', 'member');
            $attendee = $this->demoUser($organization, 'Demo Attendee', 'demo-attendee@example.test', 'member');

            $events = collect([
                [
                    'slug' => 'demo-innovation-summit-2026',
                    'title' => 'Innovation and Technology Summit 2026',
                    'description' => 'A completed technology summit prepared for the five-minute product demonstration.',
                    'starts_at' => now()->subMonths(2)->setTime(8, 0),
                    'ends_at' => now()->subMonths(2)->setTime(17, 0),
                    'status' => 'published',
                ],
                [
                    'slug' => 'demo-hackathon-2027',
                    'title' => 'Hackathon 2027',
                    'description' => 'A published upcoming hackathon for demonstrating registration and planning workflows.',
                    'starts_at' => now()->addMonths(3)->setTime(9, 0),
                    'ends_at' => now()->addMonths(3)->setTime(17, 0),
                    'status' => 'published',
                ],
            ])->map(function (array $data) use ($eventType, $organization, $organizer): Event {
                return Event::query()->updateOrCreate(
                    ['slug' => $data['slug']],
                    [
                        'organizer_id' => $organizer->id,
                        'organization_id' => $organization->id,
                        'event_type_id' => $eventType->id,
                        'title' => $data['title'],
                        'description' => $data['description'],
                        'venue' => 'University of the Visayas Main Auditorium',
                        'starts_at' => $data['starts_at'],
                        'ends_at' => $data['ends_at'],
                        'capacity' => 500,
                        'timezone' => 'Asia/Manila',
                        'visibility' => 'public',
                        'status' => $data['status'],
                        'registration_questions' => [],
                        'payment_instructions' => 'Demo payment: choose GCash or Maya, then upload valid payment proof to complete the registration walkthrough.',
                        'gcash_payment_instructions' => 'Demo GCash account: 0917-000-2027 / Hackathon Demo.',
                        'maya_payment_instructions' => 'Demo Maya account: 0917-000-2027 / Hackathon Demo.',
                    ],
                );
            });

            $venue = Venue::query()->updateOrCreate(
                ['organization_id' => $organization->id, 'name' => 'UV Main Auditorium'],
                ['type' => 'physical', 'address' => 'Cebu City', 'capacity' => 500, 'facilities' => ['Projector', 'Wi-Fi']],
            );
            $speakers = collect([
                ['name' => 'Dr. Elena Santos', 'affiliation' => 'University of the Visayas'],
                ['name' => 'Miguel Reyes', 'affiliation' => 'UV Innovation Lab'],
            ])->map(fn (array $speaker): Speaker => Speaker::query()->updateOrCreate(
                ['organization_id' => $organization->id, 'name' => $speaker['name']],
                ['affiliation' => $speaker['affiliation'], 'biography' => 'Demo speaker profile.'],
            ));

            $eventIds = [];
            foreach ($events as $event) {
                $event->venues()->syncWithoutDetaching([$venue->id => ['sort_order' => 0]]);
                $day = $event->scheduleDays()
                    ->whereDate('day_date', $event->starts_at->toDateString())
                    ->first();
                if ($day === null) {
                    $event->scheduleDays()->create([
                        'day_date' => $event->starts_at->toDateString(),
                        'title' => 'Opening Day',
                        'description' => 'The main demonstration event day.',
                        'sort_order' => 0,
                    ]);
                } else {
                    $day->update([
                        'title' => 'Opening Day',
                        'description' => 'The main demonstration event day.',
                        'sort_order' => 0,
                    ]);
                }
                $session = EventSession::query()->updateOrCreate(
                    ['event_id' => $event->id, 'title' => 'Opening and keynote session'],
                    [
                        'venue_id' => $venue->id,
                        'description' => 'Welcome, keynote presentation, and technology showcase.',
                        'day_date' => $event->starts_at->toDateString(),
                        'track' => 'Main Stage',
                        'session_category' => 'Opening',
                        'starts_at' => $event->starts_at->copy()->addMinutes(30),
                        'ends_at' => $event->starts_at->copy()->addHours(2),
                        'capacity' => 500,
                        'speakers' => [],
                        'sort_order' => 0,
                    ],
                );
                $session->presenters()->sync($speakers->take(2)->mapWithKeys(fn (Speaker $speaker, int $index): array => [$speaker->id => ['sort_order' => $index]])->all());

                TicketType::query()->updateOrCreate(
                    ['event_id' => $event->id, 'name' => 'Demo Pass'],
                    [
                        'category' => 'standard',
                        'description' => 'Paid ticket used to demonstrate public registration and payment proof submission.',
                        'price_cents' => 50000,
                        'quantity_limit' => 500,
                        'sales_starts_at' => now()->subDay(),
                        'sales_ends_at' => $event->starts_at,
                        'is_active' => true,
                    ],
                );

                foreach ([['Ava Santos', 'ava.demo@example.test'], ['Liam Reyes', 'liam.demo@example.test'], ['Mia Cruz', 'mia.demo@example.test']] as [$name, $email]) {
                    $registration = Registration::query()->updateOrCreate(
                        ['event_id' => $event->id, 'email' => $email],
                        [
                            'name' => $name,
                            'status' => 'confirmed',
                            'qr_token' => Str::random(48),
                            'management_token_hash' => hash('sha256', Str::random(64)),
                            'answers' => [],
                            'registered_at' => now(),
                            'history' => [['status' => 'confirmed', 'changed_at' => now()->toIso8601String(), 'note' => 'Hackathon demo registration.']],
                        ],
                    );
                    $registration->eventSessions()->syncWithoutDetaching([$session->id]);
                }

                EventProgramDesign::query()->updateOrCreate(
                    ['event_id' => $event->id],
                    [
                        'name' => $event->title.' Program',
                        'page_size' => 'a4',
                        'orientation' => 'portrait',
                        'document' => $this->programDocument($event),
                    ],
                );
                $eventIds[] = $event->id;
            }

            $category = NicaCategory::query()->firstOrCreate(['category_name' => 'Hackathon Demo'], ['status' => 'active']);
            $faq = NicaFaq::query()->updateOrCreate(
                ['question' => '[Demo] How do I open the schedule builder?'],
                [
                    'category_id' => $category->id,
                    'approved_answer' => 'Open an event, then choose Schedule Builder from the planning section.',
                    'alternative_questions' => ['Where can I configure the event schedule?'],
                    'keywords' => ['schedule', 'event planning'],
                    'related_module' => 'schedule',
                    'status' => 'approved',
                    'created_by' => $actor->id,
                    'updated_by' => $actor->id,
                ],
            );

            $dataset->update([
                'name' => 'Hackathon demonstration environment',
                'status' => 'ready',
                'metadata' => [
                    'organization_id' => $organization->id,
                    'user_ids' => [$owner->id, $organizer->id, $staff->id, $attendee->id],
                    'role_user_ids' => [
                        'organization_owner' => $owner->id,
                        'event_organizer' => $organizer->id,
                        'event_staff' => $staff->id,
                        'attendee' => $attendee->id,
                    ],
                    'event_ids' => $eventIds,
                    'venue_ids' => [$venue->id],
                    'speaker_ids' => $speakers->pluck('id')->map(fn (int|string $id): int => (int) $id)->all(),
                    'faq_ids' => [$faq->id],
                    'category_ids' => [$category->id],
                ],
                'initialized_at' => now(),
                'reset_at' => null,
            ]);

            return $dataset->fresh();
        });
    }

    /**
     * @param  array{role_user_ids?: array<string, int|string|null>}  $metadata
     * @return array<int, array{key: string, label: string, user_id: int|null}>
     */
    private function roleDefinitions(array $metadata): array
    {
        $roleUserIds = array_map('intval', $metadata['role_user_ids'] ?? []);

        return [
            ['key' => 'super_admin', 'label' => 'Super Admin', 'user_id' => null],
            ['key' => 'organization_owner', 'label' => 'Organization Owner', 'user_id' => $roleUserIds['organization_owner'] ?? null],
            ['key' => 'event_organizer', 'label' => 'Event Organizer', 'user_id' => $roleUserIds['event_organizer'] ?? null],
            ['key' => 'event_staff', 'label' => 'Event Staff', 'user_id' => $roleUserIds['event_staff'] ?? null],
            ['key' => 'attendee', 'label' => 'Attendee', 'user_id' => $roleUserIds['attendee'] ?? null],
        ];
    }

    public function reset(): void
    {
        DB::transaction(function (): void {
            $dataset = DemoDataset::query()->where('key', self::DATASET_KEY)->lockForUpdate()->first();
            if ($dataset === null) {
                return;
            }
            $metadata = $dataset->metadata ?? [];
            $eventIds = array_values(array_filter(array_map('intval', $metadata['event_ids'] ?? [])));
            Registration::query()->whereIn('event_id', $eventIds)->delete();
            Event::query()->whereIn('id', $eventIds)->withTrashed()->forceDelete();
            if (isset($metadata['organization_id'])) {
                Organization::query()->whereKey((int) $metadata['organization_id'])->delete();
            }
            if (! empty($metadata['user_ids'])) {
                User::withTrashed()->whereIn('id', array_map('intval', $metadata['user_ids']))->forceDelete();
            }
            if (! empty($metadata['faq_ids'])) {
                NicaFaq::query()->whereIn('id', array_map('intval', $metadata['faq_ids']))->forceDelete();
            }
            if (! empty($metadata['category_ids'])) {
                NicaCategory::query()->whereIn('id', array_map('intval', $metadata['category_ids']))->forceDelete();
            }
            $dataset->update(['status' => 'reset', 'metadata' => null, 'reset_at' => now()]);
        });
    }

    private function demoUser(Organization $organization, string $name, string $email, string $role): User
    {
        $user = User::withTrashed()->firstOrNew(['email' => $email]);
        $user->forceFill([
            'name' => $name,
            'email_verified_at' => now(),
            'password' => 'password',
            'organization_id' => $organization->id,
            'organization_role' => $role,
            'organization_permissions' => Organization::PERMISSIONS,
            'is_platform_admin' => false,
        ])->save();

        if ($user->trashed()) {
            $user->restore();
        }

        return $user;
    }

    /** @return array<string, mixed> */
    private function programDocument(Event $event): array
    {
        return [
            'active_page_id' => 'demo-page-1',
            'schedule_fingerprint' => null,
            'pages' => [[
                'id' => 'demo-page-1',
                'name' => 'Program cover',
                'width' => 794,
                'height' => 1123,
                'background' => '#f8fafc',
                'elements' => [[
                    'id' => 'demo-title',
                    'type' => 'text',
                    'x' => 72,
                    'y' => 120,
                    'width' => 650,
                    'height' => 80,
                    'rotation' => 0,
                    'content' => ['text' => $event->title],
                    'style' => ['fontSize' => 42, 'fontWeight' => 700, 'color' => '#4c1d95'],
                ]],
            ]],
        ];
    }
}
