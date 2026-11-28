<?php

namespace Database\Factories;

use App\Models\TicketOrder;
use App\Models\TicketPayment;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TicketPayment>
 */
class TicketPaymentFactory extends Factory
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
            'method' => 'gcash',
            'reference_number' => fake()->bothify('REF########'),
            'proof_path' => 'ticket-payments/proof.jpg',
            'status' => 'pending',
            'amount_cents' => 10000,
            'reviewed_by_user_id' => null,
            'review_note' => null,
            'reviewed_at' => null,
            'refund_reference' => null,
            'refunded_at' => null,
        ];
    }
}
