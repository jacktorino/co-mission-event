<?php

namespace App\Models;

use Database\Factories\SpeakerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $organization_id
 * @property string $name
 * @property string|null $affiliation
 * @property string|null $biography
 * @property string|null $photo_path
 * @property int $sessions_count
 * @property-read Organization $organization
 * @property-read Collection<int, EventSession> $sessions
 */
#[Fillable([
    'organization_id',
    'name',
    'affiliation',
    'biography',
    'photo_path',
])]
class Speaker extends Model
{
    /** @use HasFactory<SpeakerFactory> */
    use HasFactory;

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsToMany<EventSession, $this> */
    public function sessions(): BelongsToMany
    {
        return $this->belongsToMany(EventSession::class, 'event_session_speaker')
            ->withPivot('sort_order')
            ->withTimestamps();
    }

    /**
     * @return array{
     *     id: int,
     *     name: string,
     *     affiliation: string|null,
     *     biography: string|null,
     *     photo_url: string|null
     * }
     */
    public function profileData(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'affiliation' => $this->affiliation,
            'biography' => $this->biography,
            'photo_url' => $this->photo_path === null
                ? null
                : Storage::disk('public')->url($this->photo_path),
        ];
    }
}
