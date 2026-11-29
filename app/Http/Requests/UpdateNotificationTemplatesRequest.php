<?php

namespace App\Http\Requests;

use App\Services\NotificationTemplateService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateNotificationTemplatesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasOrganizationPermission('manage_events') ?? false;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $templateTypes = array_keys(app(NotificationTemplateService::class)->defaults());
        $rules = [
            'templates' => ['required', 'array:'.implode(',', $templateTypes)],
        ];

        foreach ($templateTypes as $type) {
            $rules["templates.{$type}"] = ['required', 'array:subject,body'];
            $rules["templates.{$type}.subject"] = ['required', 'string', 'max:320'];
            $rules["templates.{$type}.body"] = ['required', 'string', 'max:5000'];
        }

        return $rules;
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $templates = $this->input('templates');

            if (! is_array($templates)) {
                return;
            }

            $allowedVariables = NotificationTemplateService::VARIABLES;

            foreach ($templates as $type => $template) {
                if (! is_array($template)) {
                    continue;
                }

                foreach (['subject', 'body'] as $field) {
                    $value = $template[$field] ?? null;

                    if (! is_string($value)) {
                        continue;
                    }

                    preg_match_all('/\{([^{}]+)\}/', $value, $matches);

                    foreach ($matches[1] as $variable) {
                        if (! in_array($variable, $allowedVariables, true)) {
                            $validator->errors()->add(
                                "templates.{$type}.{$field}",
                                "The {{$variable}} placeholder is not supported.",
                            );
                        }
                    }
                }
            }
        });
    }

    /**
     * @return array<string, array{subject: string, body: string}>
     */
    public function templates(): array
    {
        /** @var array<string, array{subject: string, body: string}> $templates */
        $templates = $this->validated('templates');

        return $templates;
    }
}
