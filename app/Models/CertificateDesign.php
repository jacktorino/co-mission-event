<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int|null $created_by
 * @property string|null $design_name
 * @property string|null $orientation
 * @property array<string, mixed>|null $design_configuration
 * @property string|null $status
 * @property bool $enabled
 * @property string $eligibility_mode
 * @property string $template
 * @property string $title
 * @property string|null $message
 * @property string|null $signer_name
 * @property string|null $signer_title
 * @property string $accent_color
 * @property string $background_color
 * @property string|null $background_image_path
 * @property string|null $signature_image_path
 * @property string|null $event_logo_path
 * @property string|null $organization_logo_path
 * @property string|null $decorative_artwork_path
 * @property string $title_font
 * @property string $name_font
 * @property string $body_font
 * @property string $signer_font
 * @property-read Collection<int, CertificateDesignVersion> $versions
 */
#[Fillable(['event_id', 'design_name', 'orientation', 'design_configuration', 'status', 'created_by', 'enabled', 'eligibility_mode', 'template', 'title', 'message', 'signer_name', 'signer_title', 'accent_color', 'background_color', 'background_image_path', 'signature_image_path', 'event_logo_path', 'organization_logo_path', 'decorative_artwork_path', 'title_font', 'name_font', 'body_font', 'signer_font'])]
class CertificateDesign extends Model
{
    protected function casts(): array
    {
        return [
            'design_configuration' => 'array',
            'enabled' => 'boolean',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasMany<CertificateDesignVersion, $this> */
    public function versions(): HasMany
    {
        return $this->hasMany(CertificateDesignVersion::class, 'design_id')
            ->orderByDesc('version_number');
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
