<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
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

    /**
     * @return array{
     *     ticket_type_id: int,
     *     promo_code?: string|null,
     *     payment_method?: string|null,
     *     reference_number?: string|null
     * }|null
     */
    public function ticketPurchaseData(): ?array
    {
        $data = $this->validated();
        $ticketTypeId = $data['ticket_type_id'] ?? null;

        if (! is_int($ticketTypeId) && ! (is_string($ticketTypeId) && ctype_digit($ticketTypeId))) {
            return null;
        }

        $promoCode = $data['promo_code'] ?? null;
        $paymentMethod = $data['payment_method'] ?? null;
        $referenceNumber = $data['reference_number'] ?? null;

        return [
            'ticket_type_id' => (int) $ticketTypeId,
            'promo_code' => is_string($promoCode) ? $promoCode : null,
            'payment_method' => is_string($paymentMethod) ? $paymentMethod : null,
            'reference_number' => is_string($referenceNumber) ? $referenceNumber : null,
        ];
    }

    protected function prepareForValidation(): void
    {
        $name = $this->input('name');
        $email = $this->input('email');
        $promoCode = $this->input('promo_code');

        $this->merge([
            'name' => is_string($name) ? trim($name) : $name,
            'email' => is_string($email) ? Str::lower(trim($email)) : $email,
            'promo_code' => is_string($promoCode) ? Str::upper(trim($promoCode)) : $promoCode,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $event = $this->route('event');
        $hasSessions = $event instanceof Event && $event->eventSessions()->exists();
        $questions = $event instanceof Event
            ? $event->registration_questions ?? []
            : [];
        $activeTicketExists = $event instanceof Event
            && $event->ticketTypes()->where('is_active', true)->exists();
        $selectedTicketId = $this->input('ticket_type_id');
        $selectedTicket = $event instanceof Event
            && (is_int($selectedTicketId) || is_string($selectedTicketId) && ctype_digit($selectedTicketId))
                ? $event->ticketTypes()->whereKey((int) $selectedTicketId)->first()
                : null;
        $requiresPayment = $selectedTicket !== null && $selectedTicket->price_cents > 0;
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
            'session_ids' => $hasSessions
                ? ['sometimes', 'array', 'max:200']
                : ['prohibited'],
            'session_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('event_sessions', 'id')
                    ->where('event_id', $event instanceof Event ? $event->id : 0),
            ],
            'ticket_type_id' => $activeTicketExists
                ? [
                    'required',
                    'integer',
                    Rule::exists('ticket_types', 'id')
                        ->where('event_id', $event->id)
                        ->where('is_active', true),
                ]
                : ['prohibited'],
            'promo_code' => ['nullable', 'string', 'max:32'],
            'payment_method' => $requiresPayment
                ? ['required', Rule::in(['gcash', 'maya'])]
                : ['nullable', Rule::in(['gcash', 'maya'])],
            'payment_completed' => $requiresPayment
                ? ['required', 'accepted']
                : ['prohibited'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'payment_proof' => $requiresPayment
                ? ['required', 'string', 'max:7000000']
                : ['nullable', 'string', 'max:7000000'],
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

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $proof = $this->input('payment_proof');

            if (! is_string($proof) || $proof === '') {
                return;
            }

            if (! preg_match(
                '/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+\/=\r\n]+)$/',
                $proof,
                $matches,
            )) {
                $validator->errors()->add(
                    'payment_proof',
                    'The payment proof must be a JPEG, PNG, WebP, or PDF file.',
                );

                return;
            }

            $contents = base64_decode($matches[2], true);

            if ($contents === false || strlen($contents) > 5 * 1024 * 1024) {
                $validator->errors()->add(
                    'payment_proof',
                    'The payment proof may not be larger than 5 MB.',
                );

                return;
            }

            if ($matches[1] === 'application/pdf') {
                if (! str_starts_with($contents, '%PDF-')) {
                    $validator->errors()->add('payment_proof', 'The PDF payment proof is invalid.');
                }

                return;
            }

            $image = @getimagesizefromstring($contents);

            if ($image === false || ($image['mime'] ?? null) !== $matches[1]) {
                $validator->errors()->add('payment_proof', 'The image payment proof is invalid.');
            }
        });
    }

    /**
     * @return array{contents: string, extension: string}|null
     */
    public function decodedPaymentProof(): ?array
    {
        $proof = $this->validated('payment_proof');

        if (! is_string($proof) || $proof === '') {
            return null;
        }

        preg_match(
            '/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+\/=\r\n]+)$/',
            $proof,
            $matches,
        );

        return [
            'contents' => base64_decode($matches[2], true),
            'extension' => match ($matches[1]) {
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
                'application/pdf' => 'pdf',
            },
        ];
    }

    /** @return array<int, int> */
    public function sessionIds(): array
    {
        return array_map('intval', $this->validated()['session_ids'] ?? []);
    }
}
