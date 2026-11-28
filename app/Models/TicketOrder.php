<?php

namespace App\Models;

use Database\Factories\TicketOrderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'event_id',
    'registration_id',
    'ticket_type_id',
    'order_number',
    'ticket_name',
    'ticket_category',
    'price_cents',
    'discount_cents',
    'total_cents',
    'currency',
    'promo_code',
    'status',
])]
class TicketOrder extends Model
{
    /** @use HasFactory<TicketOrderFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'price_cents' => 'integer',
            'discount_cents' => 'integer',
            'total_cents' => 'integer',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Registration, $this> */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    /** @return BelongsTo<TicketType, $this> */
    public function ticketType(): BelongsTo
    {
        return $this->belongsTo(TicketType::class);
    }

    /** @return HasOne<TicketPayment, $this> */
    public function payment(): HasOne
    {
        return $this->hasOne(TicketPayment::class);
    }

    /** @return HasMany<TicketTransaction, $this> */
    public function transactions(): HasMany
    {
        return $this->hasMany(TicketTransaction::class);
    }
}
