<?php

namespace App\Http\Middleware;

use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketOrder;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            'accountRole' => $user === null
                ? null
                : ($user->isPlatformAdmin()
                    ? 'platform_admin'
                    : ($user->organization_id === null ? null : $user->organization_role)),
            'notificationCounts' => fn (): array => $this->notificationCounts($request),
            'organizationName' => $user?->organization?->name,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'demoMode' => $this->demoMode($request),
        ];
    }

    /** @return array{active: bool, role: string|null, user: array<string, mixed>|null} */
    private function demoMode(Request $request): array
    {
        $role = $request->session()->get('demo_role');
        $demoUserId = $request->session()->get('demo_user_id');
        $demoUser = $role !== null && $role !== 'super_admin' && is_numeric($demoUserId)
            ? User::query()->whereKey((int) $demoUserId)->first()
            : null;

        return [
            'active' => is_string($role) && $role !== 'super_admin' && $demoUser !== null,
            'role' => is_string($role) ? $role : null,
            'user' => $demoUser?->only(['id', 'name', 'email']),
        ];
    }

    /**
     * @return array{pending_payments: int, pending_registrations: int}
     */
    private function notificationCounts(Request $request): array
    {
        $user = $request->user();

        if (! $user instanceof User) {
            return [
                'pending_payments' => 0,
                'pending_registrations' => 0,
            ];
        }

        $eventsQuery = Event::query()->select('id');

        if (! $user->isPlatformAdmin()) {
            $eventsQuery->where(function (Builder $query) use ($user): void {
                $query
                    ->where('organizer_id', $user->id)
                    ->orWhereHas('users', fn (Builder $users): Builder => $users->whereKey($user->id));

                if ($user->organization_id !== null) {
                    $query->orWhere('organization_id', $user->organization_id);
                }
            });
        }

        $events = $eventsQuery->get();
        $ticketEventIds = $events
            ->filter(fn (Event $event): bool => $user->canManageEvent($event, 'manage_tickets'))
            ->modelKeys();
        $registrationEventIds = $events
            ->filter(fn (Event $event): bool => $user->canManageEvent($event, 'manage_registrations'))
            ->modelKeys();

        return [
            'pending_payments' => TicketOrder::query()
                ->whereIn('event_id', $ticketEventIds)
                ->where('status', 'pending_payment')
                ->count(),
            'pending_registrations' => Registration::query()
                ->whereIn('event_id', $registrationEventIds)
                ->where('status', 'pending')
                ->count(),
        ];
    }
}
