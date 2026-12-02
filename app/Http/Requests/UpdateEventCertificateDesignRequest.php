<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateEventCertificateDesignRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $event = $this->route('event');

        return $event instanceof Event
            && ($this->user()?->canManageEvent($event, 'manage_event_features') ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'design_name' => ['nullable', 'string', 'max:120'],
            'orientation' => ['sometimes', 'nullable', 'in:landscape,portrait'],
            'enabled' => ['required', 'boolean'],
            'eligibility_mode' => ['sometimes', 'in:all_registered,checked_in,attendance_requirements'],
            'template' => ['required', 'in:classic,modern,minimal,elegant,corporate,academic,technology,creative'],
            'title' => ['required', 'string', 'max:120'],
            'message' => ['nullable', 'string', 'max:500'],
            'signer_name' => ['nullable', 'string', 'max:120'],
            'signer_title' => ['nullable', 'string', 'max:120'],
            'accent_color' => ['required', 'regex:/\A#[0-9A-Fa-f]{6}\z/'],
            'background_color' => ['sometimes', 'nullable', 'regex:/\A#[0-9A-Fa-f]{6}\z/'],
            'elements' => ['nullable', 'array', 'max:100'],
            'elements.*' => ['array'],
            'title_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'name_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'body_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'signer_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'background_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=5000,max_height=3500'],
            'signature_image' => ['nullable', 'image', 'mimes:png,webp', 'max:2048', 'dimensions:max_width=2000,max_height=1000'],
            'event_logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=3000,max_height=3000'],
            'organization_logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=3000,max_height=3000'],
            'decorative_artwork' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=5000,max_height=3500'],
            'remove_background_image' => ['sometimes', 'boolean'],
            'remove_signature_image' => ['sometimes', 'boolean'],
            'remove_event_logo' => ['sometimes', 'boolean'],
            'remove_organization_logo' => ['sometimes', 'boolean'],
            'remove_decorative_artwork' => ['sometimes', 'boolean'],
        ];
    }
}
