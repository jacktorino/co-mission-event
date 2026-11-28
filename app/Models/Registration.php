<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $event_id
 * @property int $user_id
 * @property string $qr_token
 * @property Carbon|null $checked_in_at
 * @property-read Event $event
 * @property-read User $user
 * @property-read Checkin|null $checkin
 */
class Registration extends Model
{
    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasOne<Checkin, $this> */
    public function checkin(): HasOne
    {
        return $this->hasOne(Checkin::class);
    }
}
