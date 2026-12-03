<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\Registration;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Registration>
 */
class RegistrationFactory extends Factory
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
            'user_id' => null,
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'status' => 'confirmed',
            'qr_token' => Str::random(48),
            'ticket_status' => 'active',
            'ticket_version' => 1,
            'ticket_revoked_at' => null,
            'ticket_revoked_by' => null,
            'ticket_revocation_reason' => null,
            'management_token_hash' => hash('sha256', Str::random(64)),
            'answers' => [],
            'registered_at' => now(),
            'history' => [],
            'checked_in_at' => null,
        ];
    }
}
