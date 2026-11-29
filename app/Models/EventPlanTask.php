<?php

namespace App\Models;

use Database\Factories\EventPlanTaskFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $event_id
 * @property string $title
 * @property bool $is_completed
 * @property int $sort_order
 * @property int|null $assigned_user_id
 */
#[Fillable(['title', 'is_completed', 'sort_order', 'assigned_user_id'])]
class EventPlanTask extends Model
{
    /** @use HasFactory<EventPlanTaskFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'is_completed' => 'boolean',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<User, $this> */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }
}
