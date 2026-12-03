<?php

namespace Database\Factories;

use App\Models\Registration;
use App\Models\RegistrationTicketEmail;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RegistrationTicketEmail>
 */
class RegistrationTicketEmailFactory extends Factory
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
                ->whereKey($attributes['registration_id'])
                ->firstOrFail()
                ->event_id,
            'ticket_version' => 1,
            'email_type' => 'confirmation',
            'recipient_email' => fake()->safeEmail(),
            'subject' => 'Your registration is confirmed',
            'status' => 'pending',
            'attempt_count' => 0,
            'last_attempt_at' => null,
            'sent_at' => null,
            'transport_accepted_at' => null,
            'error_message' => null,
        ];
    }
}
