<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\TicketPromotion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TicketPromotion>
 */
class TicketPromotionFactory extends Factory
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
            'code' => fake()->unique()->bothify('SAVE####'),
            'discount_type' => 'percentage',
            'discount_value' => 10,
            'usage_limit' => null,
            'starts_at' => null,
            'ends_at' => null,
            'is_active' => true,
        ];
    }
}
