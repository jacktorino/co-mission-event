<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\CertificateDesign;
use App\Models\CertificateDesignVersion;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class EventCertificateService
{
    public const ELIGIBILITY_MODES = ['all_registered', 'checked_in', 'attendance_requirements'];

    /** @var array<int, string> */
    private const CERTIFICATE_ELIGIBLE_STATUSES = ['confirmed'];

    public function eligibilityMode(?CertificateDesign $design): string
    {
        $mode = $design?->eligibility_mode;

        return is_string($mode) && in_array($mode, self::ELIGIBILITY_MODES, true) ? $mode : 'checked_in';
    }

    /** @return array<int, array{value: string, label: string, description: string}> */
    public function eligibilityModeDefinitions(): array
    {
        return [
            ['value' => 'all_registered', 'label' => 'All confirmed attendees', 'description' => 'Issue certificates for confirmed registrations, whether or not they have checked in.'],
            ['value' => 'checked_in', 'label' => 'Checked-in attendees only', 'description' => 'Use the event check-in record as proof of attendance.'],
            ['value' => 'attendance_requirements', 'label' => 'Configured attendance requirements', 'description' => 'This event has no separate attendance requirement configured, so recorded check-ins are used.'],
        ];
    }

    /** @return Builder<Registration> */
    public function eligibleRegistrations(Event $event, ?CertificateDesign $design = null): Builder
    {
        $mode = $this->eligibilityMode($design ?? $event->certificateDesign);
        $query = $event->registrations()->getQuery()->whereIn('status', self::CERTIFICATE_ELIGIBLE_STATUSES);

        if ($mode !== 'all_registered') {
            $query->whereNotNull('checked_in_at');
        }

        return $query->distinct();
    }

    public function isRegistrationEligible(Event $event, Registration $registration, ?CertificateDesign $design = null): bool
    {
        if ($registration->event_id !== $event->id || ! in_array($registration->status, self::CERTIFICATE_ELIGIBLE_STATUSES, true)) {
            return false;
        }

        return $this->eligibilityMode($design ?? $event->certificateDesign) === 'all_registered'
            || $registration->checked_in_at !== null;
    }

    /**
     * @return array<int, array{token: string, label: string, source: string}>
     */
    public function recipientFieldDefinitions(): array
    {
        return [
            ['token' => '{{AttendeeName}}', 'label' => 'Registration name', 'source' => 'registrations.name'],
            ['token' => '{{EventName}}', 'label' => 'Event title', 'source' => 'events.title'],
            ['token' => '{{EventDate}}', 'label' => 'Event start date', 'source' => 'events.starts_at'],
            ['token' => '{{EventVenue}}', 'label' => 'Event venue', 'source' => 'events.venue'],
            ['token' => '{{CertificateNumber}}', 'label' => 'Issued certificate identifier', 'source' => 'certificates.identifier'],
            ['token' => '{{IssueDate}}', 'label' => 'Certificate issue date', 'source' => 'certificates.issued_at'],
            ['token' => '{{OrganizerName}}', 'label' => 'Event organizer name', 'source' => 'users.name'],
        ];
    }

    public function createVersion(CertificateDesign $design, ?User $creator = null): CertificateDesignVersion
    {
        return DB::transaction(function () use ($design, $creator): CertificateDesignVersion {
            $lockedDesign = CertificateDesign::query()
                ->lockForUpdate()
                ->findOrFail($design->id);
            $versionNumber = ((int) $lockedDesign->versions()->max('version_number')) + 1;

            return $lockedDesign->versions()->create([
                'version_number' => $versionNumber,
                'design_configuration' => $this->snapshot($lockedDesign),
                'created_by' => $creator?->id,
            ]);
        });
    }

    /** @return array<string, mixed> */
    public function snapshot(CertificateDesign $design): array
    {
        return [
            'design_name' => $design->design_name ?? 'Certificate of Attendance',
            'orientation' => $design->orientation ?? 'landscape',
            'status' => $design->status ?? 'draft',
            'enabled' => (bool) $design->enabled,
            'eligibility_mode' => $this->eligibilityMode($design),
            'template' => $design->template,
            'title' => $design->title,
            'message' => $design->message,
            'signer_name' => $design->signer_name,
            'signer_title' => $design->signer_title,
            'accent_color' => $design->accent_color,
            'background_color' => $design->background_color ?? '#ffffff',
            'title_font' => $design->title_font,
            'name_font' => $design->name_font,
            'body_font' => $design->body_font,
            'signer_font' => $design->signer_font,
            'background_image_path' => $design->background_image_path,
            'signature_image_path' => $design->signature_image_path,
            'event_logo_path' => $design->event_logo_path,
            'organization_logo_path' => $design->organization_logo_path,
            'decorative_artwork_path' => $design->decorative_artwork_path,
            'elements' => is_array($design->design_configuration)
                ? ($design->design_configuration['elements'] ?? [])
                : [],
        ];
    }

    public function issueIfEligible(
        Event $event,
        Registration $registration,
        ?User $issuer = null,
    ): ?Certificate {
        $design = $event->certificateDesign;

        if (
            ! $design?->enabled
            || $registration->event_id !== $event->id
            || ! $this->isRegistrationEligible($event, $registration, $design)
        ) {
            return null;
        }

        return $this->issue($event, $registration, $issuer, allowExisting: true);
    }

    public function issue(
        Event $event,
        Registration $registration,
        ?User $issuer = null,
        bool $allowExisting = false,
    ): Certificate {
        return $this->issueInternal($event, $registration, $issuer, false, $allowExisting);
    }

    public function reissue(
        Event $event,
        Registration $registration,
        ?User $issuer = null,
    ): Certificate {
        return $this->issueInternal($event, $registration, $issuer, true, false);
    }

    public function revoke(
        Event $event,
        Certificate $certificate,
        User $revoker,
        string $reason,
    ): Certificate {
        return DB::transaction(function () use ($event, $certificate, $revoker, $reason): Certificate {
            $locked = Certificate::query()->lockForUpdate()->findOrFail($certificate->id);
            abort_unless($locked->event_id === $event->id, 404);

            if ($locked->status !== 'issued') {
                throw ValidationException::withMessages(['certificate' => 'Only an active certificate can be revoked.']);
            }

            $locked->update([
                'status' => 'revoked',
                'active_registration_id' => null,
                'revoked_at' => now(),
                'revoked_by' => $revoker->id,
                'revocation_reason' => $reason,
            ]);

            return $locked->fresh();
        });
    }

    private function issueInternal(
        Event $event,
        Registration $registration,
        ?User $issuer,
        bool $reissue,
        bool $allowExisting,
    ): Certificate {
        $design = $event->certificateDesign;

        if (! $design?->enabled || ! $this->isRegistrationEligible($event, $registration, $design)) {
            throw ValidationException::withMessages(['registration' => 'This attendee is not eligible for a certificate.']);
        }

        return DB::transaction(function () use ($event, $registration, $design, $issuer, $reissue, $allowExisting): Certificate {
            Registration::query()->lockForUpdate()->findOrFail($registration->id);
            $active = Certificate::query()
                ->where('event_id', $event->id)
                ->where('registration_id', $registration->id)
                ->where('status', 'issued')
                ->lockForUpdate()
                ->first();

            if ($active !== null && ! $reissue) {
                if ($allowExisting) {
                    return $active;
                }

                throw ValidationException::withMessages(['certificate' => 'An active certificate already exists for this attendee.']);
            }

            if ($reissue && $active === null) {
                throw ValidationException::withMessages(['certificate' => 'There is no active certificate to reissue.']);
            }

            if ($active !== null) {
                $active->update([
                    'status' => 'reissued',
                    'active_registration_id' => null,
                ]);
            }

            $version = $design->versions()->latest('version_number')->first()
                ?? $this->createVersion($design, $issuer);

            return Certificate::query()->create([
                'event_id' => $event->id,
                'registration_id' => $registration->id,
                'active_registration_id' => $registration->id,
                'identifier' => $this->uniqueIdentifier(),
                'verification_token' => $this->uniqueVerificationToken(),
                'issued_at' => now(),
                'design_id' => $design->id,
                'design_version_id' => $version->id,
                'reissued_from_id' => $active?->id,
                'status' => 'issued',
                'issued_by' => $issuer?->id,
            ]);
        });
    }

    /**
     * @return array<string, string>
     */
    public function placeholderValues(Event $event, Registration $registration, ?Certificate $certificate = null): array
    {
        $event->loadMissing('organizer');

        return [
            '{{AttendeeName}}' => $registration->name ?: 'Attendee',
            '{{EventName}}' => $event->title ?: 'Event',
            '{{EventDate}}' => $event->starts_at->timezone($event->timezone)->format('F j, Y'),
            '{{EventVenue}}' => $event->venue ?: 'Venue to be announced',
            '{{CertificateNumber}}' => $certificate === null ? '' : $certificate->identifier,
            '{{IssueDate}}' => $certificate === null
                ? ''
                : $certificate->issued_at->timezone($event->timezone)->format('F j, Y'),
            '{{OrganizerName}}' => $event->organizer?->name ?: 'Event Organizer',
        ];
    }

    /**
     * Resolve tokens in a version snapshot without modifying the stored snapshot.
     *
     * @param  array<string, mixed>  $configuration
     * @return array<string, mixed>
     */
    public function resolveConfiguration(
        array $configuration,
        Event $event,
        Registration $registration,
        ?Certificate $certificate,
    ): array {
        $values = $this->placeholderValues($event, $registration, $certificate);

        return $this->resolveValue($configuration, $values);
    }

    /**
     * @param  array<string, string>  $values
     */
    private function resolveValue(mixed $value, array $values): mixed
    {
        if (is_string($value)) {
            return strtr($value, $values);
        }

        if (is_array($value)) {
            foreach ($value as $key => $item) {
                $value[$key] = $this->resolveValue($item, $values);
            }
        }

        return $value;
    }

    private function uniqueIdentifier(): string
    {
        do {
            $identifier = 'CERT-'.Str::upper(Str::random(16));
        } while (Certificate::query()->where('identifier', $identifier)->exists());

        return $identifier;
    }

    private function uniqueVerificationToken(): string
    {
        do {
            $token = Str::random(64);
        } while (Certificate::query()->where('verification_token', $token)->exists());

        return $token;
    }
}
