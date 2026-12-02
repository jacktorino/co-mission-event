<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEventScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $event = $this->route('event');

        if ($user === null || ! $event instanceof Event) {
            return false;
        }

        abort_unless($event->organization_id === $user->organization_id, 404);

        return $user->canManageEvent($event, 'manage_schedule');
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $event = $this->route('event');

        return [
            'days' => ['sometimes', 'array', 'max:50'],
            'days.*' => ['required', 'array:id,date,title,description,sort_order'],
            'days.*.id' => [
                'nullable',
                'integer',
                'distinct',
                Rule::exists('event_schedule_days', 'id')
                    ->where('event_id', $event instanceof Event ? $event->id : 0),
            ],
            'days.*.date' => ['required', 'date'],
            'days.*.title' => ['required', 'string', 'max:255'],
            'days.*.description' => ['nullable', 'string', 'max:2000'],
            'days.*.sort_order' => ['nullable', 'integer', 'min:0', 'max:50'],
            'sessions' => ['present', 'array', 'max:200'],
            'sessions.*' => ['required', 'array:id,title,description,starts_at,ends_at,track,session_category,capacity,venue_id,speaker_ids,speakers'],
            'sessions.*.id' => [
                'nullable',
                'integer',
                'distinct',
                Rule::exists('event_sessions', 'id')
                    ->where('event_id', $event instanceof Event ? $event->id : 0),
            ],
            'sessions.*.title' => ['required', 'string', 'max:255'],
            'sessions.*.description' => ['nullable', 'string', 'max:5000'],
            'sessions.*.starts_at' => ['required', 'date'],
            'sessions.*.ends_at' => ['required', 'date'],
            'sessions.*.track' => ['nullable', 'string', 'max:100'],
            'sessions.*.session_category' => ['nullable', 'string', 'max:100'],
            'sessions.*.capacity' => ['nullable', 'integer', 'min:1'],
            'sessions.*.venue_id' => [
                'nullable',
                'integer',
                Rule::exists('venues', 'id')
                    ->where('organization_id', $this->user()->organization_id),
                Rule::exists('event_venue', 'venue_id')
                    ->where('event_id', $event instanceof Event ? $event->id : 0),
            ],
            'sessions.*.speaker_ids' => ['nullable', 'array', 'max:10'],
            'sessions.*.speaker_ids.*' => [
                'required',
                'integer',
                Rule::exists('speakers', 'id')
                    ->where('organization_id', $this->user()->organization_id),
            ],
            'sessions.*.speakers' => ['nullable', 'array', 'max:10'],
            'sessions.*.speakers.*' => ['required', 'array:name,affiliation'],
            'sessions.*.speakers.*.name' => ['required', 'string', 'max:150'],
            'sessions.*.speakers.*.affiliation' => ['nullable', 'string', 'max:150'],
        ];
    }
}
