<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOrganizationInvitationRequest;
use App\Http\Requests\UpdateOrganizationMemberRequest;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use App\Notifications\OrganizationInvitationNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationStaffController extends Controller
{
    public function index(Request $request): Response
    {
        $organization = $request->user()->organization;

        return Inertia::render('organization/staff', [
            'members' => $organization->users()
                ->with('department:id,name')
                ->orderBy('name')
                ->get([
                    'id',
                    'name',
                    'email',
                    'organization_role',
                    'organization_permissions',
                    'department_id',
                ])
                ->map(fn (User $member): array => [
                    'id' => $member->id,
                    'name' => $member->name,
                    'email' => $member->email,
                    'role' => $member->organization_role,
                    'permissions' => $member->organization_permissions ?? [],
                    'department' => $member->department?->name,
                    'department_id' => $member->department_id,
                ]),
            'invitations' => $organization->invitations()
                ->whereNull('accepted_at')
                ->where('expires_at', '>', now())
                ->latest()
                ->get(['id', 'email', 'role', 'expires_at']),
            'departments' => $organization->departments()->orderBy('name')->get(['id', 'name']),
            'availablePermissions' => Organization::PERMISSIONS,
            'memberPermissions' => [
                'manageStaff' => true,
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'manageEventFeatures' => $request->user()->hasOrganizationPermission('manage_event_features'),
                'viewAnalytics' => $request->user()->hasOrganizationPermission('view_analytics'),
                'managePermissions' => $request->user()->hasOrganizationPermission('manage_permissions'),
            ],
        ]);
    }

    public function invite(StoreOrganizationInvitationRequest $request): RedirectResponse
    {
        $organization = $request->user()->organization;
        $email = Str::lower($request->validated('email'));
        $event = null;

        if ($request->filled('event_id')) {
            abort_unless(
                $request->user()->hasOrganizationPermission('manage_permissions'),
                403,
            );

            $event = $organization->events()->findOrFail($request->integer('event_id'));
        }

        if ($email === Str::lower($request->user()->email)) {
            throw ValidationException::withMessages([
                'email' => 'You are already a member of this organization.',
            ]);
        }

        $existingUser = User::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->first();

        if ($existingUser?->organization_id !== null) {
            throw ValidationException::withMessages([
                'email' => 'This account already belongs to an organization.',
            ]);
        }

        $organization->invitations()
            ->where('email', $email)
            ->whereNull('accepted_at')
            ->delete();

        $token = Str::random(64);
        $invitation = $organization->invitations()->create([
            'invited_by' => $request->user()->id,
            'event_id' => $event?->id,
            'email' => $email,
            'role' => $request->user()->hasOrganizationPermission('manage_permissions')
                ? $request->validated('role')
                : 'member',
            'event_role' => $event
                ? $request->validated('event_role', 'staff')
                : null,
            'event_permissions' => $event
                ? array_values(array_unique($request->validated('event_permissions', ['manage_checkins'])))
                : null,
            'permissions' => $request->user()->hasOrganizationPermission('manage_permissions')
                ? array_values(array_unique($request->validated('permissions', [])))
                : ['view_events'],
            'token_hash' => hash('sha256', $token),
            'expires_at' => now()->addDays(7),
        ]);

        Notification::route('mail', $email)->notify(
            new OrganizationInvitationNotification(
                $organization->name,
                route('organization.invitations.show', ['token' => $token]),
            ),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Invitation sent to {$invitation->email}.",
        ]);

        return back();
    }

    public function updateMember(
        UpdateOrganizationMemberRequest $request,
        User $member,
    ): RedirectResponse {
        abort_unless($member->organization_id === $request->user()->organization_id, 404);
        abort_if($member->organization_role === 'owner', 403);

        $data = $request->validated();

        $member->forceFill([
            'organization_role' => $data['role'],
            'department_id' => $data['department_id'] ?? null,
            'organization_permissions' => array_values(array_unique($data['permissions'] ?? [])),
        ])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Staff permissions updated.']);

        return back();
    }

    public function removeMember(Request $request, User $member): RedirectResponse
    {
        abort_unless($member->organization_id === $request->user()->organization_id, 404);
        abort_if($member->organization_role === 'owner', 403);

        $member->forceFill([
            'organization_id' => null,
            'department_id' => null,
            'organization_role' => 'member',
            'organization_permissions' => null,
        ])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Staff member removed.']);

        return back();
    }

    public function revokeInvitation(Request $request, OrganizationInvitation $invitation): RedirectResponse
    {
        abort_unless($invitation->organization_id === $request->user()->organization_id, 404);
        abort_if($invitation->accepted_at !== null, 404);

        $invitation->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Invitation revoked.']);

        return back();
    }

    public function showInvitation(Request $request, string $token): Response
    {
        $invitation = $this->findPendingInvitation($token);

        abort_unless(Str::lower($invitation->email) === Str::lower($request->user()->email), 403);
        abort_if($request->user()->organization_id !== null, 409, 'This account already belongs to an organization.');

        return Inertia::render('organization/accept-invitation', [
            'organizationName' => $invitation->organization->name,
            'email' => $invitation->email,
            'token' => $token,
        ]);
    }

    public function acceptInvitation(Request $request, string $token): RedirectResponse
    {
        $invitation = $this->findPendingInvitation($token);
        $user = $request->user();

        abort_unless(Str::lower($invitation->email) === Str::lower($user->email), 403);

        DB::transaction(function () use ($invitation, $user): void {
            $lockedInvitation = OrganizationInvitation::query()
                ->whereKey($invitation->id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);

            abort_if(
                $lockedInvitation->accepted_at !== null || $lockedInvitation->expires_at->isPast(),
                404,
            );
            abort_if($lockedUser->organization_id !== null, 409, 'This account already belongs to an organization.');

            $lockedUser->forceFill([
                'organization_id' => $lockedInvitation->organization_id,
                'organization_role' => $lockedInvitation->role,
                'organization_permissions' => $lockedInvitation->permissions,
            ])->save();

            $lockedInvitation->update(['accepted_at' => now()]);

            if ($lockedInvitation->event_id !== null) {
                $eventPermissions = $lockedInvitation->event_permissions;

                $lockedInvitation->event()->firstOrFail()->users()->syncWithoutDetaching([
                    $lockedUser->id => [
                        'role' => $lockedInvitation->event_role ?? 'staff',
                        'permissions' => $eventPermissions === null
                            ? null
                            : json_encode(
                                array_values(array_intersect(
                                    $eventPermissions,
                                    Organization::EVENT_PERMISSIONS,
                                )),
                                JSON_THROW_ON_ERROR,
                            ),
                    ],
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'You joined the organization.']);

        return redirect()->route('dashboard');
    }

    private function findPendingInvitation(string $token): OrganizationInvitation
    {
        abort_unless(strlen($token) === 64, 404);

        return OrganizationInvitation::query()
            ->with('organization:id,name')
            ->where('token_hash', hash('sha256', $token))
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->firstOrFail();
    }
}
