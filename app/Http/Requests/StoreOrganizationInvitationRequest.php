<?php

namespace App\Http\Requests;

use App\Models\Organization;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOrganizationInvitationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->hasOrganizationPermission('manage_staff') ?? false;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $canManagePermissions = $this->user()?->hasOrganizationPermission('manage_permissions') ?? false;

        return [
            'email' => ['required', 'email', 'max:255'],
            'role' => ['required', Rule::in($canManagePermissions ? ['admin', 'member'] : ['member'])],
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => [
                'string',
                Rule::in($canManagePermissions ? Organization::PERMISSIONS : ['view_events']),
            ],
            'event_id' => ['sometimes', 'nullable', 'integer', Rule::exists('events', 'id')],
            'event_role' => ['sometimes', 'nullable', Rule::in(['organizer', 'staff'])],
            'event_permissions' => ['sometimes', 'nullable', 'array'],
            'event_permissions.*' => [
                'string',
                Rule::in(Organization::EVENT_PERMISSIONS),
            ],
        ];
    }
}
