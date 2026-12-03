<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property int $id
 * @property string $category_name
 * @property string|null $description
 * @property string $status
 * @property-read Collection<int, NicaFaq> $faqs
 */
#[Fillable(['category_name', 'description', 'status'])]
class NicaCategory extends Model
{
    use SoftDeletes;

    /** @return HasMany<NicaFaq, $this> */
    public function faqs(): HasMany
    {
        return $this->hasMany(NicaFaq::class, 'category_id');
    }
}
