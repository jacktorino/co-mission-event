<?php

namespace App\Http\Requests;

use App\Models\Speaker;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSpeakerRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $speaker = $this->route('speaker');

        if ($user === null || ! $speaker instanceof Speaker) {
            return false;
        }

        abort_unless($speaker->organization_id === $user->organization_id, 404);

        return $user->hasOrganizationPermission('manage_events');
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'affiliation' => ['nullable', 'string', 'max:255'],
            'biography' => ['nullable', 'string', 'max:10000'],
            'photo' => [
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'extensions:jpg,jpeg,png,webp',
                'max:5120',
            ],
            'remove_photo' => ['sometimes', 'boolean'],
        ];
    }
}
