<?php

namespace App\Models;

use Database\Factories\RegistrationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $event_id
 * @property int|null $user_id
 * @property string $name
 * @property string $email
 * @property string $status
 * @property string $qr_token
 * @property string $ticket_status
 * @property int $ticket_version
 * @property string|null $management_token_hash
 * @property Carbon|null $ticket_revoked_at
 * @property int|null $ticket_revoked_by
 * @property string|null $ticket_revocation_reason
 * @property array<string, mixed>|null $answers
 * @property array<int, array<string, mixed>>|null $history
 * @property Carbon|null $registered_at
 * @property Carbon|null $checked_in_at
 * @property-read Event $event
 * @property-read User|null $user
 * @property-read Checkin|null $checkin
 * @property-read Collection<int, AttendeeCommunication> $communications
 * @property-read Collection<int, RegistrationTicketEvent> $ticketEvents
 * @property-read Collection<int, RegistrationTicketEmail> $ticketEmails
 * @property-read Collection<int, EventSession> $eventSessions
 */
#[Fillable([
    'event_id',
    'user_id',
    'name',
    'email',
    'status',
    'qr_token',
    'ticket_status',
    'ticket_version',
    'ticket_revoked_at',
    'ticket_revoked_by',
    'ticket_revocation_reason',
    'management_token_hash',
    'answers',
    'registered_at',
    'history',
    'checked_in_at',
])]
class Registration extends Model
{
    /** @use HasFactory<RegistrationFactory> */
    use HasFactory;

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    /** @return HasOne<Checkin, $this> */
    public function checkin(): HasOne
    {
        return $this->hasOne(Checkin::class);
    }

    /** @return HasOne<Certificate, $this> */
    public function certificate(): HasOne
    {
        return $this->hasOne(Certificate::class)->where('status', 'issued');
    }

    /** @return HasMany<Certificate, $this> */
    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class);
    }

    /** @return HasMany<AttendeeCommunication, $this> */
    public function communications(): HasMany
    {
        return $this->hasMany(AttendeeCommunication::class);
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

    /** @return HasMany<TicketOrder, $this> */
    public function ticketOrders(): HasMany
    {
        return $this->hasMany(TicketOrder::class);
    }

    /** @return BelongsToMany<EventSession, $this> */
    public function eventSessions(): BelongsToMany
    {
        return $this->belongsToMany(EventSession::class, 'event_session_registration')
            ->withTimestamps();
    }

    protected function casts(): array
    {
        return [
            'answers' => 'array',
            'history' => 'array',
            'registered_at' => 'datetime',
            'checked_in_at' => 'datetime',
            'ticket_version' => 'integer',
            'ticket_revoked_at' => 'datetime',
        ];
    }
}
