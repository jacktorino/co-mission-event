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
        return $this->user()?->hasOrganizationPermission('manage_staff')
            && $this->user()->hasOrganizationPermission('manage_permissions');
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'email', 'max:255', 'lowercase'],
            'role' => ['required', Rule::in(['admin', 'member'])],
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['string', Rule::in(Organization::PERMISSIONS)],
        ];
    }
}
