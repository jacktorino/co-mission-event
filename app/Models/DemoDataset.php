<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $key
 * @property string $name
 * @property string $status
 * @property array<string, mixed>|null $metadata
 * @property Carbon|null $initialized_at
 * @property Carbon|null $reset_at
 */
#[Fillable(['key', 'name', 'status', 'metadata', 'created_by', 'initialized_at', 'reset_at'])]
class DemoDataset extends Model
{
    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'initialized_at' => 'datetime',
            'reset_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
