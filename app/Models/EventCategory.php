<?php

namespace App\Models;

use Database\Factories\EventCategoryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property string $icon
 * @property string $color
 * @property string|null $image
 * @property int $sort_order
 * @property-read Collection<int, EventType> $types
 */
#[Fillable([
    'name',
    'slug',
    'icon',
    'color',
    'image',
    'sort_order',
])]
class EventCategory extends Model
{
    /** @use HasFactory<EventCategoryFactory> */
    use HasFactory;

    /** @return HasMany<EventType, $this> */
    public function types(): HasMany
    {
        return $this->hasMany(EventType::class, 'category_id');
    }
}
