<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $issued_at
 * @property Carbon|null $revoked_at
 */
#[Fillable(['event_id', 'registration_id', 'active_registration_id', 'identifier', 'issued_at', 'design_id', 'design_version_id', 'reissued_from_id', 'verification_token', 'status', 'issued_by', 'revoked_at', 'revoked_by', 'revocation_reason'])]
class Certificate extends Model
{
    protected function casts(): array
    {
        return ['issued_at' => 'datetime', 'revoked_at' => 'datetime'];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Registration, $this> */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    /** @return BelongsTo<Certificate, $this> */
    public function reissuedFrom(): BelongsTo
    {
        return $this->belongsTo(Certificate::class, 'reissued_from_id');
    }

    /** @return BelongsTo<User, $this> */
    public function revoker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'revoked_by');
    }

    /** @return BelongsTo<CertificateDesign, $this> */
    public function design(): BelongsTo
    {
        return $this->belongsTo(CertificateDesign::class, 'design_id');
    }

    /** @return BelongsTo<CertificateDesignVersion, $this> */
    public function designVersion(): BelongsTo
    {
        return $this->belongsTo(CertificateDesignVersion::class, 'design_version_id');
    }

    /** @return BelongsTo<User, $this> */
    public function issuer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'issued_by');
    }
}
