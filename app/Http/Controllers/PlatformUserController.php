<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePlatformUserRequest;
use App\Http\Requests\UpdatePlatformUserRequest;
use App\Models\Checkin;
use App\Models\Event;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PlatformUserController extends Controller
{
    public function index(Request $request): Response
    {
        $activePlatformAdminCount = User::query()
            ->where('is_platform_admin', true)
            ->count();
        $organizationOwnerCounts = User::query()
            ->where('organization_role', 'owner')
            ->whereNotNull('organization_id')
            ->selectRaw('organization_id, COUNT(*) as owners_count')
            ->groupBy('organization_id')
            ->pluck('owners_count', 'organization_id');

        return Inertia::render('platform/users', [
            'users' => User::withTrashed()
                ->with('organization:id,name')
                ->orderBy('name')
                ->orderBy('id')
                ->paginate(25)
                ->through(function (User $user) use (
                    $request,
                    $activePlatformAdminCount,
                    $organizationOwnerCounts,
                ): array {
                    $canRemoveActiveUser = (! $user->isPlatformAdmin() || $activePlatformAdminCount > 1)
                        && (
                            $user->organization_role !== 'owner'
                            || $user->organization_id === null
                            || $organizationOwnerCounts->get($user->organization_id, 0) > 1
                        );

                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'email_verified_at' => $user->email_verified_at?->toIso8601String(),
                        'organization_id' => $user->organization_id,
                        'organization_name' => $user->organization?->name,
                        'organization_role' => $user->organization_role,
                        'organization_permissions' => $user->organization_permissions ?? [],
                        'is_platform_admin' => $user->isPlatformAdmin(),
                        'deleted_at' => $user->deleted_at?->toIso8601String(),
                        'can_delete' => $user->id !== $request->user()->id && $canRemoveActiveUser,
                        'can_permanently_delete' => $user->id !== $request->user()->id
                            && ($user->trashed() || $canRemoveActiveUser),
                    ];
                }),
            'organizations' => Organization::query()
                ->orderBy('name')
                ->get(['id', 'name']),
            'availablePermissions' => Organization::PERMISSIONS,
            'currentUserId' => $request->user()->id,
        ]);
    }

    public function store(StorePlatformUserRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $user = (new User)->forceFill([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'email_verified_at' => null,
            'is_platform_admin' => $data['is_platform_admin'],
            ...$this->organizationAttributes($data),
        ]);
        $user->save();
        $user->sendEmailVerificationNotification();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'User created. A verification email has been sent.',
        ]);

        return back();
    }

    public function update(UpdatePlatformUserRequest $request, User $user): RedirectResponse
    {
        $data = $request->validated();
        $isPlatformAdmin = (bool) $data['is_platform_admin'];

        if ($user->is($request->user()) && ! $isPlatformAdmin) {
            throw ValidationException::withMessages([
                'is_platform_admin' => 'You cannot remove your own platform administrator access.',
            ]);
        }

        $this->ensureAnotherPlatformAdminRemains($user, $isPlatformAdmin);
        $organizationAttributes = $this->organizationAttributes($data);
        $this->ensureAnotherOrganizationOwnerRemains(
            $user,
            $organizationAttributes['organization_id'],
            $organizationAttributes['organization_role'],
        );

        $emailChanged = $user->email !== $data['email'];
        $attributes = [
            'name' => $data['name'],
            'email' => $data['email'],
            'is_platform_admin' => $isPlatformAdmin,
            ...$organizationAttributes,
        ];

        if (filled($data['password'] ?? null)) {
            $attributes['password'] = $data['password'];
        }

        if ($emailChanged) {
            $attributes['email_verified_at'] = null;
        }

        $user->forceFill($attributes)->save();

        if ($emailChanged) {
            $user->sendEmailVerificationNotification();
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'User updated.']);

        return back();
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($user->is($request->user())) {
            throw ValidationException::withMessages([
                'user' => 'You cannot deactivate your own account.',
            ]);
        }

        $this->ensureAnotherPlatformAdminRemains($user, false);
        $this->ensureAnotherOrganizationOwnerRemains($user, null, 'member');
        $user->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'User deactivated.']);

        return back();
    }

    public function restore(int $user): RedirectResponse
    {
        $deletedUser = User::withTrashed()->findOrFail($user);
        abort_unless($deletedUser->trashed(), 404);
        $deletedUser->restore();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'User reactivated.']);

        return back();
    }

    public function forceDestroy(Request $request, int $user): RedirectResponse
    {
        $user = User::withTrashed()->findOrFail($user);

        if ($user->is($request->user())) {
            throw ValidationException::withMessages([
                'user' => 'You cannot permanently delete your own account.',
            ]);
        }

        if (! $user->trashed()) {
            $this->ensureAnotherPlatformAdminRemains($user, false);
            $this->ensureAnotherOrganizationOwnerRemains($user, null, 'member');
        }

        DB::transaction(function () use ($user): void {
            if (Schema::hasTable('notifications')) {
                $user->notifications()->delete();
            }

            if (Schema::hasTable('sessions')) {
                DB::table('sessions')->where('user_id', $user->getKey())->delete();
            }

            if (Schema::hasTable('password_reset_tokens')) {
                DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            }

            Checkin::query()->where('scanned_by', $user->getKey())->delete();

            foreach (Event::withTrashed()->where('organizer_id', $user->getKey())->get() as $event) {
                $event->forceDelete();
            }

            $user->forceDelete();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'User and linked data permanently deleted.',
        ]);

        return back();
    }

    /**
     * @param  array{
     *     organization_id?: int|null,
     *     organization_role: string,
     *     organization_permissions?: array<int, string>|null
     * }  $data
     * @return array{
     *     organization_id: int|null,
     *     department_id: null,
     *     organization_role: string,
     *     organization_permissions: array<int, string>|null
     * }
     */
    private function organizationAttributes(array $data): array
    {
        $organizationId = filled($data['organization_id'] ?? null)
            ? (int) $data['organization_id']
            : null;
        $organizationRole = $organizationId === null
            ? 'member'
            : $data['organization_role'];

        return [
            'organization_id' => $organizationId,
            'department_id' => null,
            'organization_role' => $organizationRole,
            'organization_permissions' => $organizationId === null
                ? null
                : (in_array($organizationRole, ['owner', 'admin'], true)
                    ? Organization::PERMISSIONS
                    : array_values(array_unique($data['organization_permissions'] ?? []))),
        ];
    }

    private function ensureAnotherPlatformAdminRemains(User $user, bool $willRemainPlatformAdmin): void
    {
        if (! $user->isPlatformAdmin() || $willRemainPlatformAdmin) {
            return;
        }

        $anotherPlatformAdminExists = User::query()
            ->where('is_platform_admin', true)
            ->where('id', '!=', $user->getKey())
            ->exists();

        if (! $anotherPlatformAdminExists) {
            throw ValidationException::withMessages([
                'is_platform_admin' => 'At least one active platform administrator must remain.',
            ]);
        }
    }

    private function ensureAnotherOrganizationOwnerRemains(
        User $user,
        ?int $newOrganizationId,
        string $newOrganizationRole,
    ): void {
        if (
            $user->organization_role !== 'owner'
            || $user->organization_id === null
            || ($user->organization_id === $newOrganizationId && $newOrganizationRole === 'owner')
        ) {
            return;
        }

        $anotherOwnerExists = User::query()
            ->where('organization_id', $user->organization_id)
            ->where('organization_role', 'owner')
            ->where('id', '!=', $user->getKey())
            ->exists();

        if (! $anotherOwnerExists) {
            throw ValidationException::withMessages([
                'organization_role' => 'At least one active owner must remain in the organization.',
            ]);
        }
    }
}
