<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use LogicException;

class RegisterForEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array{name: string, email: string, answers: array<string, mixed>}
     */
    public function registrationData(): array
    {
        $data = $this->validated();
        $name = $data['name'] ?? null;
        $email = $data['email'] ?? null;
        $answers = $data['answers'] ?? [];

        if (! is_string($name) || ! is_string($email) || ! is_array($answers)) {
            throw new LogicException('Validated registration data has an unexpected shape.');
        }

        $validatedAnswers = [];

        foreach ($answers as $questionId => $answer) {
            if (! is_string($questionId)) {
                throw new LogicException('Validated registration answers have an unexpected key.');
            }

            $validatedAnswers[$questionId] = $answer;
        }

        return [
            'name' => $name,
            'email' => $email,
            'answers' => $validatedAnswers,
        ];
    }

    protected function prepareForValidation(): void
    {
        $name = $this->input('name');
        $email = $this->input('email');

        $this->merge([
            'name' => is_string($name) ? trim($name) : $name,
            'email' => is_string($email) ? Str::lower(trim($email)) : $email,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $event = $this->route('event');
        $questions = $event instanceof Event
            ? $event->registration_questions ?? []
            : [];
        $questionIds = collect($questions)
            ->pluck('id')
            ->filter(fn (mixed $id): bool => is_string($id))
            ->all();

        $answersRules = ['sometimes', 'array'];
        $answersRules[] = $questionIds === []
            ? 'size:0'
            : 'array:'.implode(',', $questionIds);

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'answers' => $answersRules,
        ];

        foreach ($questions as $question) {
            $questionId = $question['id'] ?? null;

            if (! is_string($questionId)) {
                continue;
            }

            $required = ($question['required'] ?? false) ? 'required' : 'nullable';
            $answerKey = 'answers.'.$questionId;

            $rules[$answerKey] = match ($question['type'] ?? 'short_text') {
                'long_text' => [$required, 'string', 'max:5000'],
                'single_choice' => [
                    $required,
                    'string',
                    Rule::in($question['options'] ?? []),
                ],
                'checkbox' => [
                    $required,
                    'accepted',
                ],
                default => [$required, 'string', 'max:255'],
            };
        }

        return $rules;
    }
}
