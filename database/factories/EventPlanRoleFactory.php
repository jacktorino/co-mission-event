<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\EventPlanRole;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventPlanRole>
 */
class EventPlanRoleFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'title' => fake()->jobTitle(),
            'user_id' => null,
        ];
    }
}
