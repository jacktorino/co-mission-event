<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\Venue;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Venue>
 */
class VenueFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'organization_id' => Organization::factory(),
            'name' => fake()->company().' Hall',
            'type' => 'physical',
            'address' => fake()->address(),
            'meeting_url' => null,
            'capacity' => fake()->numberBetween(30, 400),
            'seating_arrangement' => 'Theater',
            'facilities' => ['Wi-Fi', 'Projector'],
            'map_url' => null,
            'map_image_path' => null,
        ];
    }
}
