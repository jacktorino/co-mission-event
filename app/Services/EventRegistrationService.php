<?php

namespace App\Services;

use App\Models\AttendeeCommunication;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Notifications\RegistrationStatusNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use LogicException;

class EventRegistrationService
{
    public function __construct(
        private readonly EventSessionRegistrationService $sessionRegistrations,
    ) {}

    /**
     * @param  array{name: string, email: string, answers?: array<string, mixed>}  $data
     * @param  array{ticket_type_id: int, promo_code?: string|null, payment_method?: string|null, reference_number?: string|null, payment_proof_path?: string|null}|null  $ticketPurchase
     * @param  array<int, int>  $sessionIds
     * @return array{registration: Registration, token: string}
     */
    public function register(
        Event $event,
        array $data,
        ?array $ticketPurchase = null,
        ?TicketOrderService $ticketOrders = null,
        array $sessionIds = [],
    ): array {
        $result = DB::transaction(function () use ($event, $data, $ticketPurchase, $ticketOrders, $sessionIds): array {
            $lockedEvent = Event::query()
                ->lockForUpdate()
                ->findOrFail($event->id);

            $this->ensureRegistrationIsOpen($lockedEvent);

            $registration = $lockedEvent->registrations()
                ->where('email', $data['email'])
                ->lockForUpdate()
                ->first();

            if ($registration !== null && $registration->status !== 'cancelled') {
                throw ValidationException::withMessages([
                    'email' => 'This email is already registered for the event.',
                ]);
            }

            $selectedTicketPrice = $ticketPurchase === null
                ? 0
                : (int) $lockedEvent->ticketTypes()
                    ->whereKey($ticketPurchase['ticket_type_id'])
                    ->lockForUpdate()
                    ->value('price_cents');
            $status = $this->hasAvailableCapacity($lockedEvent)
                ? ($lockedEvent->registration_requires_approval || $selectedTicketPrice > 0 ? 'pending' : 'confirmed')
                : 'waitlisted';
            $token = Str::random(64);
            $now = now();
            $answers = $this->snapshotAnswers(
                $lockedEvent,
                $data['answers'] ?? [],
            );

            if ($registration === null) {
                $registration = $lockedEvent->registrations()->create([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'status' => $status,
                    'qr_token' => Str::random(48),
                    'management_token_hash' => hash('sha256', $token),
                    'answers' => $answers,
                    'registered_at' => $now,
                    'history' => [[
                        'status' => $status,
                        'changed_at' => $now->toIso8601String(),
                        'note' => 'Registration submitted.',
                    ]],
                ]);
            } else {
                $registration->fill([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'qr_token' => Str::random(48),
                    'answers' => $answers,
                    'registered_at' => $now,
                ]);
                $token = $this->recordStatus(
                    $registration,
                    $status,
                    'Registration submitted again.',
                    null,
                );
            }

            if ($ticketPurchase !== null) {
                if ($ticketOrders === null) {
                    throw new LogicException('A ticket order service is required for ticketed registrations.');
                }

                $order = $ticketOrders->createForRegistration(
                    $lockedEvent,
                    $registration,
                    $ticketPurchase,
                );

                if (
                    $order->total_cents === 0
                    && ! $lockedEvent->registration_requires_approval
                    && $status === 'pending'
                ) {
                    $status = 'confirmed';
                    $token = $this->recordStatus(
                        $registration,
                        $status,
                        'Free ticket issued and registration confirmed.',
                        null,
                    );
                }
            }

            if ($status !== 'waitlisted') {
                $this->sessionRegistrations->reserve(
                    $lockedEvent,
                    $registration,
                    $sessionIds,
                );
            }

            return [
                'registration' => $registration,
                'token' => $token,
                'status' => $status,
                'event_title' => $lockedEvent->title,
            ];
        });

        $this->notifyStatus(
            $result['registration'],
            $result['event_title'],
            $result['status'],
            $result['token'],
        );

        return [
            'registration' => $result['registration'],
            'token' => $result['token'],
        ];
    }

    public function approve(Event $event, Registration $registration, User $actor): void
    {
        $result = DB::transaction(function () use ($event, $registration, $actor): array {
            [$lockedEvent, $lockedRegistration] = $this->lockRecords($event, $registration);

            if ($lockedRegistration->status !== 'pending') {
                throw ValidationException::withMessages([
                    'registration' => 'Only pending registrations can be approved.',
                ]);
            }

            if ($lockedRegistration->ticketOrders()->whereIn('status', ['pending_payment', 'rejected'])->exists()) {
                throw ValidationException::withMessages([
                    'registration' => 'Verify payment before approving this registration.',
                ]);
            }

            if (
                $lockedEvent->ticketTypes()->where('is_active', true)->where('price_cents', '>', 0)->exists()
                && ! $lockedRegistration->ticketOrders()->where('status', 'paid')->exists()
            ) {
                throw ValidationException::withMessages([
                    'registration' => 'A paid ticket order is required before approving this registration.',
                ]);
            }

            $token = $this->recordStatus(
                $lockedRegistration,
                'confirmed',
                'Registration approved.',
                $actor->id,
            );

            return [$lockedRegistration, $lockedEvent->title, $token];
        });

        $this->notifyStatus($result[0], $result[1], 'confirmed', $result[2]);
    }

    public function reject(Event $event, Registration $registration, User $actor): void
    {
        $notifications = DB::transaction(function () use ($event, $registration, $actor): array {
            [$lockedEvent, $lockedRegistration] = $this->lockRecords($event, $registration);

            if (! in_array($lockedRegistration->status, ['pending', 'waitlisted'], true)) {
                throw ValidationException::withMessages([
                    'registration' => 'Only pending or waitlisted registrations can be rejected.',
                ]);
            }

            $token = $this->recordStatus(
                $lockedRegistration,
                'rejected',
                'Registration rejected by the organizer.',
                $actor->id,
            );
            $this->sessionRegistrations->release($lockedRegistration);
            $this->cancelUnpaidTicketOrders($lockedRegistration);
            $notifications = [[
                'registration' => $lockedRegistration,
                'event_title' => $lockedEvent->title,
                'status' => 'rejected',
                'token' => $token,
            ]];

            return array_merge(
                $notifications,
                $this->promoteWaitlist($lockedEvent),
            );
        });

        $this->sendNotifications($notifications);
    }

    public function cancelByOrganizer(
        Event $event,
        Registration $registration,
        User $actor,
    ): void {
        $notifications = DB::transaction(function () use ($event, $registration, $actor): array {
            [$lockedEvent, $lockedRegistration] = $this->lockRecords($event, $registration);

            if (! in_array($lockedRegistration->status, ['pending', 'confirmed', 'waitlisted'], true)) {
                throw ValidationException::withMessages([
                    'registration' => 'This registration can no longer be cancelled.',
                ]);
            }

            $token = $this->recordStatus(
                $lockedRegistration,
                'cancelled',
                'Registration cancelled by the organizer.',
                $actor->id,
            );
            $this->sessionRegistrations->release($lockedRegistration);
            $this->cancelUnpaidTicketOrders($lockedRegistration);
            $notifications = [[
                'registration' => $lockedRegistration,
                'event_title' => $lockedEvent->title,
                'status' => 'cancelled',
                'token' => $token,
            ]];

            return array_merge(
                $notifications,
                $this->promoteWaitlist($lockedEvent),
            );
        });

        $this->sendNotifications($notifications);
    }

    /**
     * @return array{registration: Registration, token: string}
     */
    public function cancel(
        Event $event,
        Registration $registration,
        string $token,
    ): array {
        $notifications = DB::transaction(function () use ($event, $registration, $token): array {
            [$lockedEvent, $lockedRegistration] = $this->lockRecords($event, $registration);

            if (
                $lockedRegistration->management_token_hash === null
                || ! hash_equals(
                    $lockedRegistration->management_token_hash,
                    hash('sha256', $token),
                )
            ) {
                abort(404);
            }

            if (! in_array($lockedRegistration->status, ['pending', 'confirmed', 'waitlisted'], true)) {
                throw ValidationException::withMessages([
                    'registration' => 'This registration can no longer be cancelled.',
                ]);
            }

            $newToken = $this->recordStatus(
                $lockedRegistration,
                'cancelled',
                'Registration cancelled by the attendee.',
                null,
            );
            $this->sessionRegistrations->release($lockedRegistration);
            $this->cancelUnpaidTicketOrders($lockedRegistration);
            $notifications = [[
                'registration' => $lockedRegistration,
                'event_title' => $lockedEvent->title,
                'status' => 'cancelled',
                'token' => $newToken,
            ]];

            return [
                'notifications' => array_merge(
                    $notifications,
                    $this->promoteWaitlist($lockedEvent),
                ),
                'registration' => $lockedRegistration,
                'token' => $newToken,
            ];
        });

        $this->sendNotifications($notifications['notifications']);

        return [
            'registration' => $notifications['registration'],
            'token' => $notifications['token'],
        ];
    }

    /**
     * @return array{0: Event, 1: Registration}
     */
    private function lockRecords(Event $event, Registration $registration): array
    {
        $lockedEvent = Event::query()
            ->lockForUpdate()
            ->findOrFail($event->id);
        $lockedRegistration = $lockedEvent->registrations()
            ->lockForUpdate()
            ->findOrFail($registration->id);

        return [$lockedEvent, $lockedRegistration];
    }

    private function ensureRegistrationIsOpen(Event $event): void
    {
        abort_unless(
            $event->status === 'published'
                && $event->visibility === 'public'
                && $event->starts_at->isFuture(),
            404,
        );
    }

    /**
     * @param  array<string, mixed>  $answers
     * @return array<string, array{question: string, value: mixed}>
     */
    private function snapshotAnswers(Event $event, array $answers): array
    {
        $questions = collect($event->registration_questions ?? [])->keyBy('id');
        $snapshots = [];

        foreach ($answers as $id => $answer) {
            $question = $questions->get($id);

            if (! is_array($question) || ! is_string($question['label'] ?? null)) {
                throw ValidationException::withMessages([
                    'answers' => 'The registration form changed. Please reload and try again.',
                ]);
            }

            $snapshots[$id] = [
                'question' => $question['label'],
                'value' => $answer,
            ];
        }

        return $snapshots;
    }

    private function hasAvailableCapacity(Event $event): bool
    {
        if ($event->capacity === null) {
            return true;
        }

        return $event->registrations()
            ->whereIn('status', ['confirmed', 'pending'])
            ->count() < $event->capacity;
    }

    private function recordStatus(
        Registration $registration,
        string $status,
        string $note,
        ?int $changedBy,
    ): string {
        $token = Str::random(64);
        $history = $registration->history ?? [];
        $history[] = [
            'status' => $status,
            'changed_at' => now()->toIso8601String(),
            'note' => $note,
            'changed_by' => $changedBy,
        ];

        $registration->forceFill([
            'status' => $status,
            'management_token_hash' => hash('sha256', $token),
            'history' => $history,
        ])->save();

        return $token;
    }

    private function cancelUnpaidTicketOrders(Registration $registration): void
    {
        $registration->ticketOrders()
            ->where(function ($query): void {
                $query->where('status', 'pending_payment')
                    ->orWhere(function ($freeOrderQuery): void {
                        $freeOrderQuery->where('status', 'paid')
                            ->where('total_cents', 0);
                    });
            })
            ->update(['status' => 'cancelled']);
    }

    /**
     * @return array<int, array{registration: Registration, event_title: string, status: string, token: string}>
     */
    private function promoteWaitlist(Event $event): array
    {
        if ($event->starts_at->isPast()) {
            return [];
        }

        $notifications = [];

        while ($this->hasAvailableCapacity($event)) {
            $registration = $event->registrations()
                ->where('status', 'waitlisted')
                ->whereDoesntHave('ticketOrders', fn ($query) => $query->where('status', 'pending_payment'))
                ->orderBy('registered_at')
                ->orderBy('id')
                ->lockForUpdate()
                ->first();

            if ($registration === null) {
                break;
            }

            $status = $event->registration_requires_approval ? 'pending' : 'confirmed';
            $token = $this->recordStatus(
                $registration,
                $status,
                'A place became available and you were moved from the waitlist.',
                null,
            );

            $notifications[] = [
                'registration' => $registration,
                'event_title' => $event->title,
                'status' => $status,
                'token' => $token,
            ];
        }

        return $notifications;
    }

    /**
     * @param  array<int, array{registration: Registration, event_title: string, status: string, token: string}>  $notifications
     */
    private function sendNotifications(array $notifications): void
    {
        foreach ($notifications as $notification) {
            $this->notifyStatus(
                $notification['registration'],
                $notification['event_title'],
                $notification['status'],
                $notification['token'],
            );
        }
    }

    private function notifyStatus(
        Registration $registration,
        string $eventTitle,
        string $status,
        string $token,
    ): void {
        $manageUrl = route('registrations.show', [
            'registration' => $registration->id,
            'token' => $token,
        ]);

        $notification = new RegistrationStatusNotification(
            $registration->name,
            $eventTitle,
            $status,
            $manageUrl,
        );

        Notification::route('mail', $registration->email)->notify($notification);

        AttendeeCommunication::query()->create([
            'registration_id' => $registration->id,
            'recipient_email' => $registration->email,
            'kind' => 'registration_status',
            'subject' => $notification->subjectLine(),
            'body' => $notification->statusMessage(),
            'sent_at' => now(),
        ]);
    }
}
