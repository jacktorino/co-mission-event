<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\Speaker;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Speaker>
 */
class SpeakerFactory extends Factory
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
            'name' => fake()->name(),
            'affiliation' => fake()->optional()->company(),
            'biography' => fake()->optional()->paragraph(),
            'photo_path' => null,
        ];
    }
}
