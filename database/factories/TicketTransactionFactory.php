<?php

namespace Database\Factories;

use App\Models\TicketOrder;
use App\Models\TicketTransaction;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TicketTransaction>
 */
class TicketTransactionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'ticket_order_id' => TicketOrder::factory(),
            'ticket_payment_id' => null,
            'actor_user_id' => null,
            'kind' => 'payment_submitted',
            'status' => 'pending',
            'amount_cents' => 10000,
            'reference' => null,
            'note' => null,
        ];
    }
}
