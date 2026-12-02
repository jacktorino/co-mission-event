<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $event_id
 * @property Carbon $day_date
 * @property string $title
 * @property string|null $description
 * @property int $sort_order
 * @property-read Event $event
 */
#[Fillable(['event_id', 'day_date', 'title', 'description', 'sort_order'])]
class EventScheduleDay extends Model
{
    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    protected function casts(): array
    {
        return ['day_date' => 'date', 'sort_order' => 'integer'];
    }
}
