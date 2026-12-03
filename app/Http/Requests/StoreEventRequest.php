<?php

namespace App\Http\Requests;

use App\Models\EventType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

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

            'venue_ids' => ['sometimes', 'array', 'max:20'],
            'venue_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('venues', 'id')
                    ->where('organization_id', $this->user()?->organization_id),
            ],

            'location_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'location_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'location_place_id' => ['nullable', 'string', 'max:255'],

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

            'registration_requires_approval' => [
                'sometimes',
                'boolean',
            ],

            'registration_questions' => [
                'sometimes',
                'array',
                'max:20',
            ],
            'clear_registration_questions' => ['sometimes', 'boolean'],

            'registration_questions.*' => [
                'required',
                'array:id,label,type,required,options',
            ],

            'registration_questions.*.id' => [
                'required',
                'string',
                'regex:/\A[a-zA-Z0-9_-]{1,64}\z/',
                'distinct',
            ],

            'registration_questions.*.label' => [
                'required',
                'string',
                'max:100',
            ],

            'registration_questions.*.type' => [
                'required',
                Rule::in(['short_text', 'long_text', 'single_choice', 'checkbox']),
            ],

            'registration_questions.*.required' => [
                'required',
                'boolean',
            ],

            'registration_questions.*.options' => [
                'nullable',
                'array',
                'min:2',
                'max:20',
            ],

            'registration_questions.*.options.*' => [
                'required',
                'string',
                'max:100',
                'distinct',
            ],

            'banner' => [
                'nullable',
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
     * @return array<int, \Closure>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $questions = $this->input('registration_questions', []);

                if (! is_array($questions)) {
                    return;
                }

                foreach ($questions as $index => $question) {
                    if (
                        is_array($question)
                        && ($question['type'] ?? null) === 'single_choice'
                        && (
                            ! is_array($question['options'] ?? null)
                            || count($question['options']) < 2
                        )
                    ) {
                        $validator->errors()->add(
                            "registration_questions.{$index}.options",
                            'Add at least two choices for this question.',
                        );
                    }
                }
            },
        ];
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
