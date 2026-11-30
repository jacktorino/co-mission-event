<?php

namespace App\Http\Requests;

use App\Models\Venue;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateVenueRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $venue = $this->route('venue');

        if ($user === null || ! $venue instanceof Venue) {
            return false;
        }

        abort_unless($venue->organization_id === $user->organization_id, 404);

        return $user->hasOrganizationPermission('manage_events');
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:200'],
            'type' => ['required', Rule::in(['physical', 'online', 'hybrid'])],
            'address' => ['nullable', 'required_if:type,physical,hybrid', 'string', 'max:2000'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'place_id' => ['nullable', 'string', 'max:255'],
            'meeting_url' => ['nullable', 'required_if:type,online,hybrid', 'url:http,https', 'max:2048'],
            'capacity' => ['nullable', 'integer', 'min:1', 'max:4294967295'],
            'seating_arrangement' => ['nullable', 'string', 'max:2000'],
            'facilities' => ['nullable', 'array', 'max:50'],
            'facilities.*' => ['required', 'string', 'max:100', 'distinct'],
            'map_url' => ['nullable', 'url:http,https', 'max:2048'],
            'map_image' => [
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'extensions:jpg,jpeg,png,webp',
                'max:5120',
            ],
            'remove_map_image' => ['sometimes', 'boolean'],
        ];
    }
}
