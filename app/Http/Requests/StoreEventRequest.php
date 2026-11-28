<?php

namespace App\Http\Requests;

use App\Models\EventType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<mixed>|string|ValidationRule>
     */
    public function rules(): array
    {
        $eventTypeId = $this->input('event_type_id');
        $templateKey = null;

        if (\is_int($eventTypeId) || \is_string($eventTypeId) && ctype_digit($eventTypeId)) {
            $templateKey = EventType::query()
                ->whereKey((int) $eventTypeId)
                ->value('template');
        }

        $templates = config('event_templates');
        $template = $templates[$templateKey] ?? $templates['general'];
        $templateSections = $template['sections'] ?? [];
        $templateDataKeys = array_keys($templateSections);

        $rules = [
            'event_type_id' => [
                'nullable',
                'required_without:category_id',
                Rule::exists('event_types', 'id')
                    ->when(
                        $this->filled('category_id'),
                        fn ($rule) => $rule->where(
                            'category_id',
                            $this->input('category_id')
                        )
                    ),
            ],

            'category_id' => [
                'nullable',
                'required_without:event_type_id',
                'exists:event_categories,id',
            ],

            'custom_type' => [
                'required_without:event_type_id',
                'nullable',
                'string',
                'max:80',
            ],

            'title' => [
                'required',
                'string',
                'max:255',
            ],

            'description' => [
                'nullable',
                'string',
                'max:10000',
            ],

            'venue' => [
                'nullable',
                'string',
                'max:255',
            ],

            'starts_at' => [
                'required',
                'date',
            ],

            'ends_at' => [
                'nullable',
                'date',
                'after:starts_at',
            ],

            'capacity' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'timezone' => [
                'nullable',
                'timezone',
            ],

            'visibility' => [
                'nullable',
                Rule::in(['public', 'private']),
            ],

            'banner' => [
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],

            'gallery' => [
                'nullable',
                'array',
                'max:10',
            ],

            'gallery.*' => [
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],

            'template_data' => [
                'nullable',
                $templateDataKeys === []
                    ? 'array'
                    : 'array:'.implode(',', $templateDataKeys),
            ],
        ];

        foreach ($templateSections as $sectionKey => $section) {
            $fields = $section['fields'] ?? [];
            $fieldKeys = array_keys($fields);

            if (($section['type'] ?? null) === 'repeater') {
                $rules["template_data.{$sectionKey}"] = ['nullable', 'array'];
                $rules["template_data.{$sectionKey}.*"] = [
                    'array:'.implode(',', $fieldKeys),
                ];
                $fieldPrefix = "template_data.{$sectionKey}.*";
            } else {
                $fieldPrefix = "template_data.{$sectionKey}";
            }

            foreach ($fields as $fieldKey => $field) {
                $rules["{$fieldPrefix}.{$fieldKey}"] = $this->templateFieldRules($field);
            }
        }

        return $rules;
    }

    /**
     * @param  array{type?: string, required?: bool, options?: array<string, string>}  $field
     * @return array<int, mixed>
     */
    private function templateFieldRules(array $field): array
    {
        $rules = ($field['required'] ?? false) ? ['required'] : ['nullable'];

        $rules[] = match ($field['type'] ?? 'text') {
            'url' => 'url',
            'datetime-local' => 'date',
            'number' => 'numeric',
            'select' => Rule::in(array_keys($field['options'] ?? [])),
            default => 'string',
        };

        if (($field['type'] ?? 'text') === 'text') {
            $rules[] = 'max:255';
        }

        return $rules;
    }
}
