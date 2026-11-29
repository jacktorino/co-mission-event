<?php

namespace App\Http\Controllers;

use App\Models\Checkin;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\EventCheckinService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EventCheckinController extends Controller
{
    public function index(Request $request, Event $event): Response
    {
        $this->ensureEventIsManageable($request, $event);

        return Inertia::render('events/check-in/index', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'attendeesUrl' => route('events.attendees.index', $event),
            'rosterUrl' => route('events.attendees.roster', $event),
            'syncUrl' => route('events.attendees.sync', $event),
            'report' => $this->report($event),
        ]);
    }

    public function roster(Request $request, Event $event): JsonResponse
    {
        $this->ensureEventIsManageable($request, $event);

        $attendees = $this->eligibleRegistrations($event)
            ->orderBy('id')
            ->simplePaginate(500, ['id', 'event_id', 'name', 'qr_token', 'checked_in_at']);

        return response()->json([
            'data' => $attendees->getCollection()->map(
                static fn (Registration $registration): array => [
                    'id' => $registration->id,
                    'name' => $registration->name,
                    'qr_token' => $registration->qr_token,
                    'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
                ],
            )->values(),
            'next_page_url' => $attendees->nextPageUrl(),
        ]);
    }

    public function sync(
        Request $request,
        Event $event,
        EventCheckinService $checkins,
    ): JsonResponse {
        $this->ensureEventIsManageable($request, $event);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $data = $request->validate([
            'entry_point' => ['required', 'string', 'max:100'],
            'checkins' => ['required', 'array', 'min:1', 'max:250'],
            'checkins.*.client_id' => ['required', 'string', 'alpha_dash', 'max:80', 'distinct'],
            'checkins.*.qr_token' => ['required', 'string', 'size:48', 'regex:/\\A[A-Za-z0-9]+\\z/'],
            'checkins.*.method' => ['required', 'in:qr,manual'],
            'checkins.*.scanned_at' => ['nullable', 'date'],
        ]);
        $items = $data['checkins'];
        $registrations = $event->registrations()
            ->whereIn('qr_token', array_column($items, 'qr_token'))
            ->get(['id', 'event_id', 'qr_token'])
            ->keyBy('qr_token');
        $results = [];

        foreach ($items as $item) {
            $registration = $registrations->get($item['qr_token']);

            if (! $registration instanceof Registration) {
                $results[] = [
                    'client_id' => $item['client_id'],
                    'status' => 'invalid',
                    'message' => 'This ticket is not valid for this event.',
                ];

                continue;
            }

            try {
                $created = $checkins->checkIn(
                    $event,
                    $registration,
                    $actor,
                    trim($data['entry_point']),
                    $item['method'],
                    $item['scanned_at'] ?? null,
                );
                $registration->refresh();
                $results[] = [
                    'client_id' => $item['client_id'],
                    'registration_id' => $registration->id,
                    'status' => $created ? 'checked_in' : 'already_checked_in',
                    'message' => $created ? 'Check-in recorded.' : 'This attendee was already checked in.',
                    'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
                ];
            } catch (ValidationException $exception) {
                $attendeeErrors = $exception->errors()['attendee'] ?? [];
                $message = is_string($attendeeErrors[0] ?? null)
                    ? $attendeeErrors[0]
                    : 'This attendee cannot be checked in.';

                $results[] = [
                    'client_id' => $item['client_id'],
                    'registration_id' => $registration->id,
                    'status' => 'not_eligible',
                    'message' => $message,
                ];
            }
        }

        return response()->json(['results' => $results]);
    }

    /**
     * @return Builder<Registration>
     */
    private function eligibleRegistrations(Event $event): Builder
    {
        $registrations = Registration::query()
            ->where('event_id', $event->id)
            ->where('status', 'confirmed');
        $hasPaidTicketTypes = $event->ticketTypes()
            ->where('is_active', true)
            ->where('price_cents', '>', 0)
            ->exists();

        if ($hasPaidTicketTypes) {
            $registrations->whereHas('ticketOrders', static function (Builder $orders): void {
                $orders->where('status', 'paid');
            });
        }

        return $registrations;
    }

    /**
     * @return array{
     *     eligible: int,
     *     checked_in: int,
     *     remaining: int,
     *     by_entry_point: array<int, array{entry_point: string, count: int}>,
     *     recent: array<int, array{name: string, scanned_at: string, entry_point: string, method: string, scanner: string}>
     * }
     */
    private function report(Event $event): array
    {
        $eligible = $this->eligibleRegistrations($event);
        $eligibleCount = (clone $eligible)->count();
        $checkedInCount = (clone $eligible)->whereNotNull('checked_in_at')->count();
        $eventCheckins = Checkin::query()
            ->whereHas('registration', static function (Builder $registrations) use ($event): void {
                $registrations->where('event_id', $event->id);
            });
        $byEntryPoint = (clone $eventCheckins)
            ->selectRaw("COALESCE(entry_point, 'Manual check-in') as entry_point, count(*) as count")
            ->groupBy('entry_point')
            ->orderBy('entry_point')
            ->get()
            ->map(static fn (Checkin $checkin): array => [
                'entry_point' => (string) $checkin->entry_point,
                'count' => (int) $checkin->count,
            ])
            ->all();
        $recent = $eventCheckins
            ->with(['registration:id,name', 'scanner:id,name'])
            ->orderByDesc('scanned_at')
            ->orderByDesc('id')
            ->limit(20)
            ->get()
            ->map(static fn (Checkin $checkin): array => [
                'name' => $checkin->registration->name,
                'scanned_at' => $checkin->scanned_at->toIso8601String(),
                'entry_point' => $checkin->entry_point ?? 'Manual check-in',
                'method' => $checkin->method,
                'scanner' => $checkin->scanner->name,
            ])
            ->all();

        return [
            'eligible' => $eligibleCount,
            'checked_in' => $checkedInCount,
            'remaining' => max(0, $eligibleCount - $checkedInCount),
            'by_entry_point' => $byEntryPoint,
            'recent' => $recent,
        ];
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
