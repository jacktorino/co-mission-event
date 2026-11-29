<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $registration_id
 * @property int $scanned_by
 * @property Carbon $scanned_at
 * @property string|null $entry_point
 * @property string $method
 * @property Carbon|null $device_scanned_at
 * @property-read Registration $registration
 */
#[Fillable([
    'registration_id',
    'scanned_by',
    'scanned_at',
    'entry_point',
    'method',
    'device_scanned_at',
])]
class Checkin extends Model
{
    /** @return BelongsTo<Registration, $this> */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    /** @return BelongsTo<User, $this> */
    public function scanner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'scanned_by')->withTrashed();
    }

    protected function casts(): array
    {
        return [
            'scanned_at' => 'datetime',
            'device_scanned_at' => 'datetime',
        ];
    }
}
