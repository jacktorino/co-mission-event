<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $avatar_path
 * @property int|null $organization_id
 * @property bool $is_platform_admin
 * @property int|null $department_id
 * @property string $organization_role
 * @property array<int, string>|null $organization_permissions
 * @property-read Organization|null $organization
 * @property-read Department|null $department
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable(['name', 'email', 'password', 'avatar_path'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, SoftDeletes, TwoFactorAuthenticatable;

    protected $appends = ['avatar'];

    protected function avatar(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->avatar_path === null
            ? null
            : Storage::disk('public')->url($this->avatar_path));
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Department, $this> */
    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    /** @return HasMany<Event, $this> */
    public function organizedEvents(): HasMany
    {
        return $this->hasMany(Event::class, 'organizer_id');
    }

    /** @return BelongsToMany<Event, $this> */
    public function assignedEvents(): BelongsToMany
    {
        return $this->belongsToMany(Event::class)
            ->withPivot('role')
            ->withTimestamps();
    }

    /** @return HasMany<OrganizationInvitation, $this> */
    public function organizationInvitations(): HasMany
    {
        return $this->hasMany(OrganizationInvitation::class, 'invited_by');
    }

    public function hasOrganizationPermission(string $permission): bool
    {
        if ($this->isPlatformAdmin() || in_array($this->organization_role, ['owner', 'admin'], true)) {
            return true;
        }

        $permissions = $this->organization_permissions ?? [];

        return in_array($permission, $permissions, true)
            || ($permission !== 'manage_events' && in_array('manage_events', $permissions, true));
    }

    public function isPlatformAdmin(): bool
    {
        return (bool) $this->is_platform_admin;
    }

    public function canManageEvent(Event $event, string $permission): bool
    {
        if ($this->isPlatformAdmin()) {
            return true;
        }

        if ($event->organizer_id === $this->id) {
            return in_array($permission, Organization::EVENT_PERMISSIONS, true);
        }

        $assignment = $event->users()
            ->whereKey($this->id)
            ->first();

        $role = $assignment?->pivot?->role;
        $permissions = $assignment?->pivot?->permissions;

        if (is_string($permissions)) {
            $permissions = json_decode($permissions, true);
        }

        if ($role === 'organizer' && $permissions === []) {
            return in_array($permission, Organization::EVENT_PERMISSIONS, true);
        }

        if ($assignment !== null && $permissions !== null) {
            return $permission === 'access_event'
                || in_array($permission, $permissions, true);
        }

        if ($event->organization_id !== null
            && $event->organization_id === $this->organization_id) {
            return $this->hasOrganizationPermission('manage_events')
                || $this->hasOrganizationPermission($permission);
        }

        return match ($role) {
            'organizer' => in_array($permission, Organization::EVENT_PERMISSIONS, true),
            'staff' => in_array($permission, ['access_event', 'manage_checkins'], true),
            default => false,
        };
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'is_platform_admin' => 'boolean',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'organization_permissions' => 'array',
        ];
    }
}
