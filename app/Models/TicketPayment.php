<?php

namespace App\Models;

use Database\Factories\TicketPaymentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'ticket_order_id',
    'method',
    'reference_number',
    'proof_path',
    'status',
    'amount_cents',
    'reviewed_by_user_id',
    'review_note',
    'reviewed_at',
    'refund_reference',
    'refunded_at',
])]
class TicketPayment extends Model
{
    /** @use HasFactory<TicketPaymentFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'amount_cents' => 'integer',
            'reviewed_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<TicketOrder, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(TicketOrder::class, 'ticket_order_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_user_id')->withTrashed();
    }

    /** @return HasMany<TicketTransaction, $this> */
    public function transactions(): HasMany
    {
        return $this->hasMany(TicketTransaction::class);
    }
}
