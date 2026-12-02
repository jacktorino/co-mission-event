<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $event_id
 * @property int|null $venue_id
 * @property string $title
 * @property string|null $description
 * @property Carbon $day_date
 * @property string|null $track
 * @property string|null $session_category
 * @property Carbon $starts_at
 * @property Carbon $ends_at
 * @property int|null $capacity
 * @property array<int, array{name: string, affiliation: string|null}>|null $speakers
 * @property int $sort_order
 * @property-read Event $event
 * @property-read Venue|null $venue
 * @property-read Collection<int, Registration> $registrations
 * @property-read Collection<int, Speaker> $presenters
 */
#[Fillable([
    'event_id',
    'venue_id',
    'title',
    'description',
    'day_date',
    'track',
    'session_category',
    'starts_at',
    'ends_at',
    'capacity',
    'speakers',
    'sort_order',
])]
class EventSession extends Model
{
    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Venue, $this> */
    public function venue(): BelongsTo
    {
        return $this->belongsTo(Venue::class);
    }

    /** @return BelongsToMany<Registration, $this> */
    public function registrations(): BelongsToMany
    {
        return $this->belongsToMany(Registration::class, 'event_session_registration')
            ->withTimestamps();
    }

    /** @return BelongsToMany<Speaker, $this> */
    public function presenters(): BelongsToMany
    {
        return $this->belongsToMany(Speaker::class, 'event_session_speaker')
            ->withPivot('sort_order')
            ->withTimestamps()
            ->orderByPivot('sort_order');
    }

    protected function casts(): array
    {
        return [
            'day_date' => 'date',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'capacity' => 'integer',
            'speakers' => 'array',
        ];
    }
}
