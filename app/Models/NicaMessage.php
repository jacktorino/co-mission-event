<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property-read NicaConversation $conversation
 * @property-read Collection<int, NicaFeedback> $feedback
 */
#[Fillable(['conversation_id', 'sender_type', 'message_content', 'response_source', 'metadata'])]
class NicaMessage extends Model
{
    use SoftDeletes;

    protected function casts(): array
    {
        return ['metadata' => 'array'];
    }

    /** @return BelongsTo<NicaConversation, $this> */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(NicaConversation::class, 'conversation_id');
    }

    /** @return HasMany<NicaFeedback, $this> */
    public function feedback(): HasMany
    {
        return $this->hasMany(NicaFeedback::class, 'message_id');
    }
}
