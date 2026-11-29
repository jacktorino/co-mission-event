<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\EventPlanTask;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EventPlanTask>
 */
class EventPlanTaskFactory extends Factory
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
            'title' => fake()->sentence(4),
            'is_completed' => false,
            'sort_order' => 0,
            'assigned_user_id' => null,
        ];
    }
}
