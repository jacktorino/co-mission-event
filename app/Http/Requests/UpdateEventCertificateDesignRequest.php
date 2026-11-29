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
            && $this->user()?->organization_id === $event->organization_id
            && ($this->user()?->hasOrganizationPermission('manage_events') ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'enabled' => ['required', 'boolean'],
            'template' => ['required', 'in:classic,modern,minimal'],
            'title' => ['required', 'string', 'max:120'],
            'message' => ['nullable', 'string', 'max:500'],
            'signer_name' => ['nullable', 'string', 'max:120'],
            'signer_title' => ['nullable', 'string', 'max:120'],
            'accent_color' => ['required', 'regex:/\A#[0-9A-Fa-f]{6}\z/'],
            'title_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'name_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'body_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'signer_font' => ['required', 'in:sans,serif,cursive,monospace'],
            'background_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=5000,max_height=3500'],
            'signature_image' => ['nullable', 'image', 'mimes:png,webp', 'max:2048', 'dimensions:max_width=2000,max_height=1000'],
            'remove_background_image' => ['required', 'boolean'],
            'remove_signature_image' => ['required', 'boolean'],
        ];
    }
}
