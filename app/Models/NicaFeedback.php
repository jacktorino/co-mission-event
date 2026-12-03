<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** @property-read NicaMessage $message */
#[Fillable(['message_id', 'user_id', 'feedback_type', 'feedback_comment'])]
class NicaFeedback extends Model
{
    use SoftDeletes;

    /** @return BelongsTo<NicaMessage, $this> */
    public function message(): BelongsTo
    {
        return $this->belongsTo(NicaMessage::class, 'message_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
