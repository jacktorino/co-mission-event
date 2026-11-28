<?php

namespace Database\Factories;

use App\Models\Registration;
use App\Models\TicketOrder;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TicketOrder>
 */
class TicketOrderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'registration_id' => Registration::factory(),
            'event_id' => fn (array $attributes): int => Registration::query()
                ->findOrFail($attributes['registration_id'])
                ->event_id,
            'ticket_type_id' => null,
            'order_number' => fake()->unique()->bothify('EVT-##########'),
            'ticket_name' => 'General admission',
            'ticket_category' => 'standard',
            'price_cents' => 0,
            'discount_cents' => 0,
            'total_cents' => 0,
            'currency' => 'PHP',
            'promo_code' => null,
            'status' => 'paid',
        ];
    }
}
