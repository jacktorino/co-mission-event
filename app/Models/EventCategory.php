<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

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
    use HasFactory;

    public function types(): HasMany
    {
        return $this->hasMany(EventType::class, 'category_id');
    }
}
