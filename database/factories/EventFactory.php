<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\EventType;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = fake()->sentence(3);

        return [
            'organizer_id' => User::factory()->organizationOwner(),
            'organization_id' => fn (array $attributes): int => User::query()
                ->findOrFail($attributes['organizer_id'])
                ->organization_id,
            'event_type_id' => EventType::factory(),
            'title' => $title,
            'slug' => Str::slug($title).'-'.Str::lower(Str::random(6)),
            'description' => fake()->paragraph(),
            'venue' => fake()->address(),
            'starts_at' => now()->addDays(30),
            'ends_at' => now()->addDays(30)->addHours(2),
            'capacity' => 100,
            'timezone' => 'Asia/Manila',
            'visibility' => 'public',
            'status' => 'published',
            'registration_requires_approval' => false,
            'registration_questions' => [],
        ];
    }
}
