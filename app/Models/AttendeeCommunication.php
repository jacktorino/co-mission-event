<?php

namespace App\Models;

use Database\Factories\AttendeeCommunicationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $registration_id
 * @property int|null $sent_by_user_id
 * @property string $recipient_email
 * @property string $kind
 * @property string $subject
 * @property string $body
 * @property Carbon $sent_at
 * @property-read Registration $registration
 * @property-read User|null $sentBy
 */
#[Fillable([
    'registration_id',
    'sent_by_user_id',
    'recipient_email',
    'kind',
    'subject',
    'body',
    'sent_at',
])]
class AttendeeCommunication extends Model
{
    /** @use HasFactory<AttendeeCommunicationFactory> */
    use HasFactory;

    /** @return BelongsTo<Registration, $this> */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    /** @return BelongsTo<User, $this> */
    public function sentBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sent_by_user_id')->withTrashed();
    }

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
        ];
    }
}
