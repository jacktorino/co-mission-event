<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateEventProgramDesignRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'page_size' => ['required', 'in:a4,letter,custom'],
            'orientation' => ['required', 'in:portrait,landscape'],
            'document' => ['required', 'array:pages,active_page_id,schedule_fingerprint'],
            'document.schedule_fingerprint' => ['nullable', 'string', 'max:80'],
            'document.active_page_id' => ['required', 'string', 'max:80'],
            'document.pages' => ['required', 'array', 'min:1', 'max:20'],
            'document.pages.*' => ['required', 'array'],
            'document.pages.*.id' => ['required', 'string', 'max:80'],
            'document.pages.*.name' => ['required', 'string', 'max:100'],
            'document.pages.*.width' => ['required', 'numeric', 'min:240', 'max:3000'],
            'document.pages.*.height' => ['required', 'numeric', 'min:240', 'max:3000'],
            'document.pages.*.background' => ['required', 'string', 'max:100'],
            'document.pages.*.elements' => ['required', 'array', 'max:100'],
            'document.pages.*.elements.*' => ['required', 'array'],
            'document.pages.*.elements.*.id' => ['required', 'string', 'max:80'],
            'document.pages.*.elements.*.type' => ['required', 'in:text,shape,circle,line,divider,icon,sticker,table,timeline,image,schedule'],
            'document.pages.*.elements.*.x' => ['required', 'numeric', 'min:-3000', 'max:6000'],
            'document.pages.*.elements.*.y' => ['required', 'numeric', 'min:-3000', 'max:6000'],
            'document.pages.*.elements.*.width' => ['required', 'numeric', 'min:10', 'max:6000'],
            'document.pages.*.elements.*.height' => ['required', 'numeric', 'min:10', 'max:6000'],
            'document.pages.*.elements.*.rotation' => ['required', 'numeric', 'min:-360', 'max:360'],
            'document.pages.*.elements.*.content' => ['required', 'array'],
            'document.pages.*.elements.*.style' => ['required', 'array'],
        ];
    }
}
