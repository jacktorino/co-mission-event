<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property int $id
 * @property int|null $category_id
 * @property string $question
 * @property string $approved_answer
 * @property array<int, string>|null $alternative_questions
 * @property array<int, string>|null $keywords
 * @property string|null $related_module
 * @property string $status
 * @property-read NicaCategory|null $category
 * @property-read User|null $creator
 * @property-read User|null $updater
 */
#[Fillable(['category_id', 'question', 'approved_answer', 'alternative_questions', 'keywords', 'related_module', 'status', 'created_by', 'updated_by'])]
class NicaFaq extends Model
{
    use SoftDeletes;

    protected function casts(): array
    {
        return [
            'alternative_questions' => 'array',
            'keywords' => 'array',
        ];
    }

    /** @return BelongsTo<NicaCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(NicaCategory::class, 'category_id');
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return BelongsTo<User, $this> */
    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
