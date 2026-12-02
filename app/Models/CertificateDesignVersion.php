<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $design_id
 * @property int $version_number
 * @property array<string, mixed> $design_configuration
 * @property int|null $created_by
 * @property Carbon $created_at
 * @property-read CertificateDesign $design
 * @property-read User|null $creator
 */
#[Fillable(['design_id', 'version_number', 'design_configuration', 'created_by'])]
class CertificateDesignVersion extends Model
{
    protected function casts(): array
    {
        return ['design_configuration' => 'array'];
    }

    /** @return BelongsTo<CertificateDesign, $this> */
    public function design(): BelongsTo
    {
        return $this->belongsTo(CertificateDesign::class, 'design_id');
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
