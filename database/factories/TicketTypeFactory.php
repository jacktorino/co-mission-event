<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\TicketType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TicketType>
 */
class TicketTypeFactory extends Factory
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
            'name' => fake()->unique()->words(2, true),
            'category' => 'standard',
            'description' => fake()->sentence(),
            'price_cents' => 0,
            'quantity_limit' => null,
            'sales_starts_at' => null,
            'sales_ends_at' => null,
            'is_active' => true,
        ];
    }
}
