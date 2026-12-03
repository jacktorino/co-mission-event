<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\EventRegistrationService;
use App\Services\RegistrationTicketDeliveryService;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventRegistrationController extends Controller
{
    public function index(Request $request, Event $event): Response
    {
        $this->ensureEventIsManageable($request, $event);
        $requestedStatus = $request->query('status');
        $activeStatus = is_string($requestedStatus)
            && in_array($requestedStatus, [
                'pending',
                'confirmed',
                'waitlisted',
                'cancelled',
                'rejected',
            ], true)
                ? $requestedStatus
                : 'all';
        $query = $event->registrations();

        if ($activeStatus !== 'all') {
            $query->where('status', $activeStatus);
        }

        $query->with(['ticketEmails' => fn ($emails) => $emails
            ->where('email_type', 'confirmation')
            ->latest('id')]);

        return Inertia::render('events/registrations', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
                'capacity' => $event->capacity,
                'registration_requires_approval' => $event->registration_requires_approval,
            ],
            'registrations' => $query
                ->orderByDesc('registered_at')
                ->orderByDesc('id')
                ->paginate(30)
                ->through(fn (Registration $registration): array => [
                    'id' => $registration->id,
                    'name' => $registration->name,
                    'email' => $registration->email,
                    'status' => $registration->status,
                    'ticket_status' => $registration->ticket_status,
                    'ticket_email' => $registration->ticketEmails
                        ->firstWhere('ticket_version', $registration->ticket_version),
                    'ticket_qr_url' => route('events.registrations.ticket-qr', [
                        'event' => $event,
                        'registration' => $registration,
                    ]),
                    'registered_at' => $registration->registered_at?->toIso8601String(),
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
                    'history' => $registration->history ?? [],
                ]),
            'statusCounts' => $event->registrations()
                ->selectRaw('status, count(*) as aggregate')
                ->groupBy('status')
                ->pluck('aggregate', 'status'),
            'activeStatus' => $activeStatus,
        ]);
    }

    public function ticketQr(
        Request $request,
        Event $event,
        Registration $registration,
    ): \Symfony\Component\HttpFoundation\Response {
        $this->ensureEventIsManageable($request, $event);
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

    public function resendTicket(
        Request $request,
        Event $event,
        Registration $registration,
        RegistrationTicketDeliveryService $delivery,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $email = $delivery->resendConfirmation($event, $registration);

        return back()->with(
            $email?->status === 'sent' ? 'success' : 'error',
            $email?->status === 'sent'
                ? 'The QR ticket email was sent again.'
                : 'This registration is not eligible for a QR ticket email yet.',
        );
    }

    public function approve(
        Request $request,
        Event $event,
        Registration $registration,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        $registrations->approve($event, $registration, $actor);

        return back()->with('success', 'Registration approved.');
    }

    public function reject(
        Request $request,
        Event $event,
        Registration $registration,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        $registrations->reject($event, $registration, $actor);

        return back()->with('success', 'Registration rejected.');
    }

    public function cancel(
        Request $request,
        Event $event,
        Registration $registration,
        EventRegistrationService $registrations,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        $registrations->cancelByOrganizer($event, $registration, $actor);

        return back()->with('success', 'Registration cancelled.');
    }

    private function ensureEventIsManageable(Request $request, Event $event): void
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User
                && ($user->isPlatformAdmin() || $event->organization_id === $user->organization_id),
            404,
        );
    }
}
