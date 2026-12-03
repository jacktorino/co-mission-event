<?php

namespace App\Models;

use Database\Factories\RegistrationTicketEmailFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $last_attempt_at
 * @property Carbon|null $sent_at
 * @property Carbon|null $transport_accepted_at
 */
#[Fillable(['registration_id', 'event_id', 'ticket_version', 'email_type', 'recipient_email', 'subject', 'status', 'attempt_count', 'last_attempt_at', 'sent_at', 'transport_accepted_at', 'error_message'])]
class RegistrationTicketEmail extends Model
{
    /** @use HasFactory<RegistrationTicketEmailFactory> */
    use HasFactory;

    /** @return BelongsTo<Registration, $this> */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    protected function casts(): array
    {
        return [
            'ticket_version' => 'integer',
            'attempt_count' => 'integer',
            'last_attempt_at' => 'datetime',
            'sent_at' => 'datetime',
            'transport_accepted_at' => 'datetime',
        ];
    }
}
