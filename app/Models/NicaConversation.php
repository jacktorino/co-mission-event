<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property-read User $user
 * @property-read Organization|null $organization
 * @property-read Event|null $event
 * @property-read Collection<int, NicaMessage> $messages
 */
#[Fillable(['user_id', 'organization_id', 'event_id', 'conversation_title', 'status', 'context'])]
class NicaConversation extends Model
{
    use SoftDeletes;

    protected function casts(): array
    {
        return ['context' => 'array'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasMany<NicaMessage, $this> */
    public function messages(): HasMany
    {
        return $this->hasMany(NicaMessage::class, 'conversation_id');
    }
}
