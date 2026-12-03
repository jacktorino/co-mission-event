<?php

namespace App\Models;

use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $organizer_id
 * @property int|null $organization_id
 * @property int $event_type_id
 * @property string|null $custom_type
 * @property string $title
 * @property string $slug
 * @property string|null $description
 * @property string|null $venue
 * @property float|null $location_latitude
 * @property float|null $location_longitude
 * @property string|null $location_place_id
 * @property string $status
 * @property Carbon $starts_at
 * @property Carbon|null $ends_at
 * @property int|null $capacity
 * @property string $timezone
 * @property string $visibility
 * @property string|null $banner_path
 * @property bool $registration_requires_approval
 * @property array<int, array<string, mixed>>|null $registration_questions
 * @property string|null $payment_instructions
 * @property string|null $gcash_payment_instructions
 * @property string|null $maya_payment_instructions
 * @property string|null $payment_qr_path
 * @property string|null $gcash_qr_path
 * @property string|null $maya_qr_path
 * @property-read Organization|null $organization
 * @property-read Collection<int, Registration> $registrations
 * @property-read Collection<int, EventSession> $eventSessions
 * @property-read Collection<int, EventScheduleDay> $scheduleDays
 * @property-read EventProgramDesign|null $programDesign
 * @property-read Collection<int, Venue> $venues
 * @property-read Collection<int, TicketType> $ticketTypes
 * @property-read Collection<int, TicketPromotion> $ticketPromotions
 * @property-read Collection<int, TicketOrder> $ticketOrders
 * @property-read Collection<int, RegistrationTicketEvent> $ticketEvents
 * @property-read Collection<int, RegistrationTicketEmail> $ticketEmails
 * @property-read Collection<int, EventModuleItem> $moduleItems
 * @property-read Collection<int, EventModuleSetting> $moduleSettings
 * @property-read Collection<int, EventPlanTask> $planTasks
 * @property-read Collection<int, EventPlanRole> $planRoles
 */
#[Fillable([
    'organizer_id',
    'organization_id',
    'event_type_id',
    'custom_type',
    'title',
    'slug',
    'description',
    'venue',
    'location_latitude',
    'location_longitude',
    'location_place_id',
    'starts_at',
    'ends_at',
    'capacity',
    'timezone',
    'visibility',
    'banner_path',
    'registration_requires_approval',
    'registration_questions',
    'payment_instructions',
    'gcash_payment_instructions',
    'maya_payment_instructions',
    'payment_qr_path',
    'gcash_qr_path',
    'maya_qr_path',
    'status',
    'template_data',
])]
class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
            'template_data' => 'array',
            'registration_requires_approval' => 'boolean',
            'registration_questions' => 'array',
            'location_latitude' => 'float',
            'location_longitude' => 'float',
        ];
    }

    /** @return BelongsTo<EventType, $this> */
    public function type(): BelongsTo
    {
        return $this->belongsTo(EventType::class, 'event_type_id');
    }

    /** @return BelongsTo<User, $this> */
    public function organizer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'organizer_id')->withTrashed();
    }

    /** @return BelongsToMany<User, $this> */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)
            ->withTrashed()
            ->withPivot('role', 'permissions')
            ->withTimestamps();
    }

    /** @return Builder<User> */
    public function assignableStaff(): Builder
    {
        return User::query()
            ->where(function (Builder $query): void {
                $query->whereIn('id', $this->users()->select('users.id'))
                    ->orWhere('id', $this->organizer_id);
            });
    }

    /**
     * @return array<int, int>
     */
    public function assignableStaffIds(): array
    {
        return $this->assignableStaff()
            ->pluck('users.id')
            ->map(fn (int|string $id): int => (int) $id)
            ->all();
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return HasMany<Registration, $this> */
    public function registrations(): HasMany
    {
        return $this->hasMany(Registration::class);
    }

    /** @return HasOne<CertificateDesign, $this> */
    public function certificateDesign(): HasOne
    {
        return $this->hasOne(CertificateDesign::class);
    }

    /** @return HasMany<Certificate, $this> */
    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class);
    }

    /** @return HasMany<EventModuleItem, $this> */
    public function moduleItems(): HasMany
    {
        return $this->hasMany(EventModuleItem::class);
    }

    /** @return HasMany<EventModuleSetting, $this> */
    public function moduleSettings(): HasMany
    {
        return $this->hasMany(EventModuleSetting::class);
    }

    /** @return HasMany<EventPlanTask, $this> */
    public function planTasks(): HasMany
    {
        return $this->hasMany(EventPlanTask::class);
    }

    /** @return HasMany<EventPlanRole, $this> */
    public function planRoles(): HasMany
    {
        return $this->hasMany(EventPlanRole::class);
    }

    /** @return HasMany<EventSession, $this> */
    public function eventSessions(): HasMany
    {
        return $this->hasMany(EventSession::class);
    }

    /** @return HasMany<EventScheduleDay, $this> */
    public function scheduleDays(): HasMany
    {
        return $this->hasMany(EventScheduleDay::class)->orderBy('sort_order');
    }

    /** @return HasOne<EventProgramDesign, $this> */
    public function programDesign(): HasOne
    {
        return $this->hasOne(EventProgramDesign::class);
    }

    /** @return BelongsToMany<Venue, $this> */
    public function venues(): BelongsToMany
    {
        return $this->belongsToMany(Venue::class, 'event_venue')
            ->withPivot('sort_order')
            ->withTimestamps()
            ->orderByPivot('sort_order');
    }

    /** @return HasMany<TicketType, $this> */
    public function ticketTypes(): HasMany
    {
        return $this->hasMany(TicketType::class);
    }

    /** @return HasMany<TicketPromotion, $this> */
    public function ticketPromotions(): HasMany
    {
        return $this->hasMany(TicketPromotion::class);
    }

    /** @return HasMany<TicketOrder, $this> */
    public function ticketOrders(): HasMany
    {
        return $this->hasMany(TicketOrder::class);
    }

    /** @return HasMany<RegistrationTicketEvent, $this> */
    public function ticketEvents(): HasMany
    {
        return $this->hasMany(RegistrationTicketEvent::class);
    }

    /** @return HasMany<RegistrationTicketEmail, $this> */
    public function ticketEmails(): HasMany
    {
        return $this->hasMany(RegistrationTicketEmail::class);
    }
}
