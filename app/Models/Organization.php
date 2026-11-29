<?php

namespace App\Models;

use Database\Factories\OrganizationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property string|null $description
 * @property string|null $website
 * @property string|null $phone
 * @property string|null $logo_path
 * @property string $primary_color
 * @property-read Collection<int, User> $users
 * @property-read Collection<int, Department> $departments
 * @property-read Collection<int, OrganizationInvitation> $invitations
 * @property-read Collection<int, Event> $events
 * @property-read Collection<int, Speaker> $speakers
 * @property-read Collection<int, Venue> $venues
 * @property-read Collection<int, OrganizationNotificationTemplate> $notificationTemplates
 */
#[Fillable([
    'name',
    'slug',
    'description',
    'website',
    'phone',
    'logo_path',
    'primary_color',
])]
class Organization extends Model
{
    /** @use HasFactory<OrganizationFactory> */
    use HasFactory;

    public const PERMISSIONS = [
        'view_events',
        'manage_events',
        'manage_registrations',
        'manage_attendees',
        'manage_checkins',
        'manage_event_features',
        'manage_schedule',
        'manage_tickets',
        'manage_profile',
        'manage_staff',
        'manage_departments',
        'manage_permissions',
        'view_analytics',
    ];

    public const EVENT_PERMISSIONS = [
        'manage_registrations',
        'manage_attendees',
        'manage_checkins',
        'manage_event_features',
        'manage_schedule',
        'manage_tickets',
    ];

    /** @return HasMany<User, $this> */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** @return HasMany<Department, $this> */
    public function departments(): HasMany
    {
        return $this->hasMany(Department::class);
    }

    /** @return HasMany<OrganizationInvitation, $this> */
    public function invitations(): HasMany
    {
        return $this->hasMany(OrganizationInvitation::class);
    }

    /** @return HasMany<Event, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    /** @return HasMany<Speaker, $this> */
    public function speakers(): HasMany
    {
        return $this->hasMany(Speaker::class);
    }

    /** @return HasMany<Venue, $this> */
    public function venues(): HasMany
    {
        return $this->hasMany(Venue::class);
    }

    /** @return HasMany<OrganizationNotificationTemplate, $this> */
    public function notificationTemplates(): HasMany
    {
        return $this->hasMany(OrganizationNotificationTemplate::class);
    }
}
