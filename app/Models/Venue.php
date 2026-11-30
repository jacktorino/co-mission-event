<?php

namespace App\Models;

use Database\Factories\VenueFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $organization_id
 * @property-read Organization $organization
 * @property string $name
 * @property string $type
 * @property string|null $address
 * @property float|null $latitude
 * @property float|null $longitude
 * @property string|null $place_id
 * @property string|null $meeting_url
 * @property int|null $capacity
 * @property string|null $seating_arrangement
 * @property array<int, string>|null $facilities
 * @property string|null $map_url
 * @property string|null $map_image_path
 * @property int $events_count
 * @property int $sessions_count
 * @property-read Collection<int, Event> $events
 * @property-read Collection<int, EventSession> $sessions
 */
#[Fillable([
    'organization_id',
    'name',
    'type',
    'address',
    'latitude',
    'longitude',
    'place_id',
    'meeting_url',
    'capacity',
    'seating_arrangement',
    'facilities',
    'map_url',
    'map_image_path',
])]
class Venue extends Model
{
    /** @use HasFactory<VenueFactory> */
    use HasFactory;

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsToMany<Event, $this> */
    public function events(): BelongsToMany
    {
        return $this->belongsToMany(Event::class, 'event_venue')
            ->withPivot('sort_order')
            ->withTimestamps();
    }

    /** @return HasMany<EventSession, $this> */
    public function sessions(): HasMany
    {
        return $this->hasMany(EventSession::class);
    }

    /**
     * @return array{
     *     id: int,
     *     name: string,
     *     type: string,
     *     address: string|null,
     *     latitude: float|null,
     *     longitude: float|null,
     *     capacity: int|null,
     *     seating_arrangement: string|null,
     *     facilities: array<int, string>,
     *     map_url: string|null,
     *     map_image_url: string|null
     * }
     */
    public function publicData(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'type' => $this->type,
            'address' => $this->address,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'capacity' => $this->capacity,
            'seating_arrangement' => $this->seating_arrangement,
            'facilities' => $this->facilities ?? [],
            'map_url' => $this->map_url,
            'place_id' => $this->place_id,
            'map_image_url' => $this->map_image_path === null
                ? null
                : Storage::disk('public')->url($this->map_image_path),
        ];
    }

    /**
     * @return array{
     *     id: int,
     *     name: string,
     *     type: string,
     *     address: string|null,
     *     capacity: int|null,
     *     seating_arrangement: string|null,
     *     facilities: array<int, string>,
     *     map_url: string|null,
     *     map_image_url: string|null,
     *     meeting_url: string|null
     * }
     */
    public function attendeeData(bool $includeMeetingLink): array
    {
        return [
            ...$this->publicData(),
            'meeting_url' => $includeMeetingLink ? $this->meeting_url : null,
        ];
    }

    /**
     * @return array{
     *     id: int,
     *     name: string,
     *     type: string,
     *     address: string|null,
     *     capacity: int|null,
     *     seating_arrangement: string|null,
     *     facilities: array<int, string>,
     *     map_url: string|null,
     *     map_image_url: string|null,
     *     meeting_url: string|null,
     *     events_count: int,
     *     sessions_count: int
     * }
     */
    public function managementData(): array
    {
        return [
            ...$this->attendeeData(true),
            'events_count' => $this->events_count,
            'sessions_count' => $this->sessions_count,
        ];
    }

    protected function casts(): array
    {
        return [
            'capacity' => 'integer',
            'latitude' => 'float',
            'longitude' => 'float',
            'facilities' => 'array',
        ];
    }
}
