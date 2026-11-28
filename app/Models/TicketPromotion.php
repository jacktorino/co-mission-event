<?php

namespace App\Models;

use Database\Factories\TicketPromotionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'event_id',
    'code',
    'discount_type',
    'discount_value',
    'usage_limit',
    'starts_at',
    'ends_at',
    'is_active',
])]
class TicketPromotion extends Model
{
    /** @use HasFactory<TicketPromotionFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'discount_value' => 'integer',
            'usage_limit' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
