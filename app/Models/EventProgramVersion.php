<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $event_program_design_id
 * @property int $version_number
 * @property string $name
 * @property string $page_size
 * @property string $orientation
 * @property array<string, mixed> $document
 * @property Carbon|null $published_at
 * @property int|null $published_by
 * @property-read User|null $publisher
 */
#[Fillable(['event_program_design_id', 'version_number', 'name', 'page_size', 'orientation', 'document', 'published_at', 'published_by'])]
class EventProgramVersion extends Model
{
    protected function casts(): array
    {
        return ['document' => 'array', 'published_at' => 'datetime'];
    }

    /** @return BelongsTo<EventProgramDesign, $this> */
    public function design(): BelongsTo
    {
        return $this->belongsTo(EventProgramDesign::class, 'event_program_design_id');
    }

    /** @return BelongsTo<User, $this> */
    public function publisher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'published_by');
    }
}
