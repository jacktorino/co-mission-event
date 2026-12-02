<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $event_id
 * @property string $name
 * @property string $page_size
 * @property string $orientation
 * @property array<string, mixed> $document
 * @property int|null $published_version_id
 * @property-read Event $event
 * @property-read EventProgramVersion|null $publishedVersion
 * @property-read Collection<int, EventProgramVersion> $versions
 */
#[Fillable(['event_id', 'name', 'page_size', 'orientation', 'document', 'published_version_id'])]
class EventProgramDesign extends Model
{
    protected function casts(): array
    {
        return ['document' => 'array'];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasMany<EventProgramVersion, $this> */
    public function versions(): HasMany
    {
        return $this->hasMany(EventProgramVersion::class)->orderByDesc('version_number');
    }

    /** @return BelongsTo<EventProgramVersion, $this> */
    public function publishedVersion(): BelongsTo
    {
        return $this->belongsTo(EventProgramVersion::class, 'published_version_id');
    }
}
