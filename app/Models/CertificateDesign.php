<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['event_id', 'enabled', 'template', 'title', 'message', 'signer_name', 'signer_title', 'accent_color', 'background_image_path', 'signature_image_path', 'title_font', 'name_font', 'body_font', 'signer_font'])]
class CertificateDesign extends Model
{
    protected function casts(): array
    {
        return ['enabled' => 'boolean'];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
