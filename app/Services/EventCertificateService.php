<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
use App\Models\Registration;
use Illuminate\Support\Str;

class EventCertificateService
{
    public function issueIfEligible(Event $event, Registration $registration): ?Certificate
    {
        $design = $event->certificateDesign;

        if (
            ! $design?->enabled
            || $registration->event_id !== $event->id
            || $registration->status !== 'confirmed'
            || $registration->checked_in_at === null
        ) {
            return null;
        }

        return Certificate::query()->firstOrCreate(
            ['registration_id' => $registration->id],
            [
                'event_id' => $event->id,
                'identifier' => 'CERT-'.Str::upper(Str::random(16)),
                'issued_at' => now(),
            ],
        );
    }
}
