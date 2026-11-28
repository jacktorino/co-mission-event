<?php

namespace Database\Factories;

use App\Models\AttendeeCommunication;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AttendeeCommunication>
 */
class AttendeeCommunicationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'recipient_email' => fake()->safeEmail(),
            'kind' => 'organizer_message',
            'subject' => fake()->sentence(4),
            'body' => fake()->paragraph(),
            'sent_at' => now(),
        ];
    }
}
