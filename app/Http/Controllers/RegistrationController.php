<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterForEventRequest;
use App\Models\Event;
use App\Models\Registration;
use App\Services\EventRegistrationService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationController extends Controller
{
    public function store(
        RegisterForEventRequest $request,
        Event $event,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $result = $registrations->register($event, $request->registrationData());

        return redirect()->route('registrations.show', [
            'registration' => $result['registration']->id,
            'token' => $result['token'],
        ])->with('success', 'Your registration has been received.');
    }

    public function show(Registration $registration, string $token): Response
    {
        abort_unless(
            $registration->management_token_hash !== null
                && hash_equals(
                    $registration->management_token_hash,
                    hash('sha256', $token),
                ),
            404,
        );

        $registration->load('event');

        return Inertia::render('registrations/show', [
            'registration' => [
                'id' => $registration->id,
                'event_title' => $registration->event->title,
                'name' => $registration->name,
                'status' => $registration->status,
                'registered_at' => $registration->registered_at?->toIso8601String(),
                'can_cancel' => in_array(
                    $registration->status,
                    ['pending', 'confirmed', 'waitlisted'],
                    true,
                ),
                'cancel_url' => route('registrations.cancel', [
                    'event' => $registration->event_id,
                    'registration' => $registration->id,
                    'token' => $token,
                ]),
                'answers' => collect($registration->answers ?? [])
                    ->map(function (mixed $answer): array {
                        $value = is_array($answer)
                            ? ($answer['value'] ?? '')
                            : $answer;
                        $label = is_array($answer)
                            ? ($answer['question'] ?? 'Registration question')
                            : 'Registration question';

                        return [
                            'question' => $label,
                            'answer' => is_bool($value) ? ($value ? 'Yes' : 'No') : (string) $value,
                        ];
                    })
                    ->values()
                    ->all(),
                'history' => collect($registration->history ?? [])
                    ->map(fn (array $entry): array => [
                        'status' => $entry['status'] ?? $registration->status,
                        'changed_at' => $entry['changed_at'] ?? null,
                        'note' => $entry['note'] ?? null,
                    ])
                    ->all(),
            ],
        ]);
    }

    public function cancel(
        Event $event,
        Registration $registration,
        string $token,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $result = $registrations->cancel($event, $registration, $token);

        return redirect()->route('registrations.show', [
            'registration' => $result['registration']->id,
            'token' => $result['token'],
        ])->with('success', 'Your registration has been cancelled.');
    }
}
