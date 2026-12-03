<?php

namespace App\Http\Controllers;

use App\Http\Requests\RegisterForEventRequest;
use App\Models\Event;
use App\Models\Registration;
use App\Services\EventRegistrationService;
use App\Services\EventSessionRegistrationService;
use App\Services\TicketOrderService;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class RegistrationController extends Controller
{
    public function store(
        RegisterForEventRequest $request,
        Event $event,
        EventRegistrationService $registrations,
        TicketOrderService $ticketOrders,
    ): RedirectResponse {
        $ticketPurchase = $request->ticketPurchaseData();
        $paymentProof = $request->decodedPaymentProof();

        if ($ticketPurchase !== null && $paymentProof !== null) {
            $paymentProofPath = 'ticket-payments/'.Str::random(40).'.'.$paymentProof['extension'];

            if (! Storage::disk('local')->put($paymentProofPath, $paymentProof['contents'])) {
                throw new RuntimeException('Unable to store payment proof.');
            }

            $ticketPurchase['payment_proof_path'] = $paymentProofPath;
        } else {
            $paymentProofPath = null;
        }

        try {
            $result = $registrations->register(
                $event,
                $request->registrationData(),
                $ticketPurchase,
                $ticketOrders,
                $request->sessionIds(),
            );
        } catch (ValidationException $exception) {
            if ($paymentProofPath !== null) {
                Storage::disk('local')->delete($paymentProofPath);
            }

            throw $exception;
        }

        return redirect()->route('events.show', [
            'event' => $event->slug,
            'registration' => $result['registration']->id,
            'token' => $result['token'],
        ])->with('success', 'Your registration has been received.');
    }

    public function show(
        Registration $registration,
        string $token,
        EventSessionRegistrationService $sessionRegistrations,
    ): Response {
        abort_unless(
            $registration->management_token_hash !== null
                && hash_equals(
                    $registration->management_token_hash,
                    hash('sha256', $token),
                ),
            404,
        );

        $registration->load(['event.venues', 'certificate']);
        $ticketOrder = $registration->ticketOrders()
            ->with('payment')
            ->latest('id')
            ->first();
        $sessionOptions = $sessionRegistrations->attendeeOptions(
            $registration->event,
            $registration,
        );
        $canUpdateSessions = in_array($registration->status, ['pending', 'confirmed'], true)
            && $registration->event->starts_at->isFuture()
            && $sessionOptions !== [];
        $qrRenderer = new ImageRenderer(new RendererStyle(320, 4), new SvgImageBackEnd);
        $qrSvg = (new Writer($qrRenderer))->writeString($registration->qr_token);

        return Inertia::render('registrations/show', [
            'registration' => [
                'id' => $registration->id,
                'event_title' => $registration->event->title,
                'certificate_url' => $registration->certificate === null
                    ? null
                    : route('certificates.show', $registration->certificate->identifier),
                'venues' => $registration->event->venues
                    ->map(fn ($venue): array => $venue->attendeeData(
                        $registration->status === 'confirmed',
                    ))
                    ->all(),
                'timezone' => $registration->event->timezone,
                'name' => $registration->name,
                'status' => $registration->status,
                'registered_at' => $registration->registered_at?->toIso8601String(),
                'qr_code_url' => 'data:image/svg+xml;base64,'.base64_encode($qrSvg),
                'ticket_order' => $ticketOrder === null ? null : [
                    'order_number' => $ticketOrder->order_number,
                    'ticket_name' => $ticketOrder->ticket_name,
                    'ticket_category' => $ticketOrder->ticket_category,
                    'price_cents' => $ticketOrder->price_cents,
                    'discount_cents' => $ticketOrder->discount_cents,
                    'total_cents' => $ticketOrder->total_cents,
                    'currency' => $ticketOrder->currency,
                    'status' => $ticketOrder->status,
                    'payment_method' => $ticketOrder->payment?->method,
                    'payment_status' => $ticketOrder->payment?->status,
                    'payment_instructions' => $ticketOrder->payment?->method === 'maya'
                        ? ($registration->event->maya_payment_instructions ?? $registration->event->payment_instructions)
                        : ($registration->event->gcash_payment_instructions ?? $registration->event->payment_instructions),
                    'payment_qr_url' => ($ticketOrder->payment?->method === 'maya'
                        ? $registration->event->maya_qr_path
                        : $registration->event->gcash_qr_path) === null
                        ? null
                        : Storage::disk('public')->url($ticketOrder->payment?->method === 'maya'
                            ? $registration->event->maya_qr_path
                            : $registration->event->gcash_qr_path),
                ],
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
                'session_options' => $sessionOptions,
                'session_update_url' => $canUpdateSessions
                    ? route('registrations.sessions.update', [
                        'event' => $registration->event_id,
                        'registration' => $registration->id,
                        'token' => $token,
                    ])
                    : null,
                'session_selection_message' => $registration->status === 'waitlisted'
                    && $sessionOptions !== []
                        ? 'Session selections can be made after your event place is confirmed.'
                        : null,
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
                'communications' => $registration->communications()
                    ->orderByDesc('sent_at')
                    ->limit(50)
                    ->get()
                    ->map(fn ($communication): array => [
                        'id' => $communication->id,
                        'kind' => $communication->kind,
                        'subject' => $communication->subject,
                        'body' => $communication->body,
                        'sent_at' => $communication->sent_at->toIso8601String(),
                    ])
                    ->all(),
            ],
        ]);
    }

    public function ticketQr(Registration $registration, string $token): SymfonyResponse
    {
        abort_unless(
            $registration->management_token_hash !== null
                && hash_equals(
                    $registration->management_token_hash,
                    hash('sha256', $token),
                ),
            404,
        );

        $renderer = new ImageRenderer(new RendererStyle(320, 4), new SvgImageBackEnd);
        $svg = (new Writer($renderer))->writeString($registration->qr_token);
        $svgStart = strpos($svg, '<svg');
        $svg = $svgStart === false ? trim($svg) : substr($svg, $svgStart);

        return response($svg, headers: [
            'Cache-Control' => 'private, no-store',
            'Content-Type' => 'image/svg+xml; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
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
