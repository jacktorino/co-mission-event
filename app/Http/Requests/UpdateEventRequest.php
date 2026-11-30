<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $event = $this->route('event');

        return $user !== null
            && $user->hasOrganizationPermission('manage_events')
            && $event instanceof Event;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'location_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'location_place_id' => ['nullable', 'string', 'max:255'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'venue_ids' => ['sometimes', 'array', 'max:20'],
            'venue_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('venues', 'id')
                    ->where('organization_id', $this->user()?->organization_id),
            ],
            'timezone' => ['required', 'timezone'],
            'visibility' => ['required', Rule::in(['public', 'private'])],
            'registration_requires_approval' => ['sometimes', 'boolean'],
            'registration_questions' => ['sometimes', 'array', 'max:20'],
            'clear_registration_questions' => ['sometimes', 'boolean'],
            'registration_questions.*' => ['required', 'array:id,label,type,required,options'],
            'registration_questions.*.id' => [
                'required',
                'string',
                'regex:/\A[a-zA-Z0-9_-]{1,64}\z/',
                'distinct',
            ],
            'registration_questions.*.label' => ['required', 'string', 'max:100'],
            'registration_questions.*.type' => [
                'required',
                Rule::in(['short_text', 'long_text', 'single_choice', 'checkbox']),
            ],
            'registration_questions.*.required' => ['required', 'boolean'],
            'registration_questions.*.options' => ['nullable', 'array', 'min:2', 'max:20'],
            'registration_questions.*.options.*' => ['required', 'string', 'max:100', 'distinct'],
            'banner' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_banner' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<int, \Closure>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $event = $this->route('event');
                $questions = $this->input('registration_questions', []);
                $venueIds = $this->input('venue_ids');

                if (
                    $event instanceof Event
                    && is_array($venueIds)
                    && ! $validator->errors()->has('venue_ids')
                    && $event->eventSessions()
                        ->whereNotNull('venue_id')
                        ->whereNotIn('venue_id', $venueIds)
                        ->exists()
                ) {
                    $validator->errors()->add(
                        'venue_ids',
                        'A venue assigned to a session cannot be removed from this event.',
                    );
                }

                if (
                    $event instanceof Event
                    && ! $validator->errors()->hasAny(['starts_at', 'ends_at', 'timezone'])
                    && $event->eventSessions()->exists()
                ) {
                    $timezone = $this->input('timezone');
                    $startsAt = Carbon::parse($this->input('starts_at'), $timezone)->utc();
                    $endsAt = filled($this->input('ends_at'))
                        ? Carbon::parse($this->input('ends_at'), $timezone)->utc()
                        : null;

                    foreach ($event->eventSessions as $session) {
                        if ($session->starts_at->lt($startsAt)) {
                            $validator->errors()->add(
                                'starts_at',
                                'The event cannot start after one of its scheduled sessions.',
                            );

                            break;
                        }
                    }

                    if ($endsAt !== null) {
                        foreach ($event->eventSessions as $session) {
                            if ($session->ends_at->gt($endsAt)) {
                                $validator->errors()->add(
                                    'ends_at',
                                    'The event cannot end before one of its scheduled sessions.',
                                );

                                break;
                            }
                        }
                    }
                }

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
}
