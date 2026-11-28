<?php

namespace App\Http\Requests;

use App\Models\Event;
use App\Models\Registration;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSessionRegistrationsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $event = $this->route('event');
        $registration = $this->route('registration');
        $token = $this->route('token');

        if (! $event instanceof Event || ! $registration instanceof Registration || ! is_string($token)) {
            return false;
        }

        abort_unless(
            $registration->event_id === $event->id
                && $registration->management_token_hash !== null
                && hash_equals($registration->management_token_hash, hash('sha256', $token)),
            404,
        );

        return in_array($registration->status, ['pending', 'confirmed'], true)
            && $event->starts_at->isFuture();
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $event = $this->route('event');
        $hasSessions = $event instanceof Event && $event->eventSessions()->exists();

        return [
            'session_ids' => $hasSessions
                ? ['sometimes', 'array', 'max:200']
                : ['prohibited'],
            'session_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('event_sessions', 'id')
                    ->where('event_id', $event instanceof Event ? $event->id : 0),
            ],
        ];
    }

    /** @return array<int, int> */
    public function sessionIds(): array
    {
        return array_map('intval', $this->validated()['session_ids'] ?? []);
    }
}
