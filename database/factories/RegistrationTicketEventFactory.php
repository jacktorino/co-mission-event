<?php

namespace Database\Factories;

use App\Models\Registration;
use App\Models\RegistrationTicketEvent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RegistrationTicketEvent>
 */
class RegistrationTicketEventFactory extends Factory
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
            'action' => 'generated',
            'token_hash' => hash('sha256', fake()->unique()->uuid()),
            'reason' => null,
            'performed_by' => null,
        ];
    }
}
