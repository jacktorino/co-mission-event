<?php

use App\Models\CertificateDesign;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\EventCertificateService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function certificateDesignImage(string $name): UploadedFile
{
    $content = base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=',
        true,
    );

    if (! is_string($content)) {
        throw new RuntimeException('Invalid image test fixture.');
    }

    return UploadedFile::fake()->createWithContent($name, $content);
}

function certificateDesignPayload(): array
{
    return [
        'enabled' => true,
        'template' => 'classic',
        'title' => 'Certificate of Achievement',
        'message' => 'has completed',
        'signer_name' => 'Jordan Lee',
        'signer_title' => 'Event Director',
        'accent_color' => '#166534',
        'title_font' => 'sans',
        'name_font' => 'serif',
        'body_font' => 'sans',
        'signer_font' => 'cursive',
        'remove_background_image' => false,
        'remove_signature_image' => false,
    ];
}

beforeEach(function (): void {
    $this->owner = User::factory()->organizationOwner()->create();
    $this->event = Event::factory()->create([
        'organizer_id' => $this->owner->id,
        'organization_id' => $this->owner->organization_id,
    ]);
});

test('event managers can save certificate artwork and signature images', function () {
    Storage::fake('public');

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'background_image' => certificateDesignImage('background.png'),
            'signature_image' => certificateDesignImage('signature.png'),
        ])
        ->assertRedirect();

    $design = CertificateDesign::query()->whereBelongsTo($this->event)->firstOrFail();

    expect($design->background_image_path)
        ->not->toBeEmpty()
        ->and($design->signature_image_path)
        ->not->toBeEmpty()
        ->and($design->signer_font)
        ->toBe('cursive');

    Storage::disk('public')->assertExists($design->background_image_path);
    Storage::disk('public')->assertExists($design->signature_image_path);
});

test('event managers can save all certificate asset types', function () {
    Storage::fake('public');

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'event_logo' => certificateDesignImage('event-logo.png'),
            'organization_logo' => certificateDesignImage('organization-logo.png'),
            'decorative_artwork' => certificateDesignImage('artwork.png'),
        ])
        ->assertRedirect();

    $design = CertificateDesign::query()->whereBelongsTo($this->event)->firstOrFail();

    expect($design->event_logo_path)
        ->not->toBeEmpty()
        ->and($design->organization_logo_path)
        ->not->toBeEmpty()
        ->and($design->decorative_artwork_path)
        ->not->toBeEmpty();

    Storage::disk('public')->assertExists($design->event_logo_path);
    Storage::disk('public')->assertExists($design->organization_logo_path);
    Storage::disk('public')->assertExists($design->decorative_artwork_path);
});

test('event managers can remove saved certificate artwork and signature images', function () {
    Storage::fake('public');
    $backgroundPath = 'certificates/designs/background.png';
    $signaturePath = 'certificates/designs/signature.png';
    Storage::disk('public')->put($backgroundPath, 'background');
    Storage::disk('public')->put($signaturePath, 'signature');
    $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'background_image_path' => $backgroundPath,
        'signature_image_path' => $signaturePath,
    ]);

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'remove_background_image' => true,
            'remove_signature_image' => true,
        ])
        ->assertRedirect();

    expect($this->event->certificateDesign->background_image_path)
        ->toBeNull()
        ->and($this->event->certificateDesign->signature_image_path)
        ->toBeNull();

    Storage::disk('public')->assertMissing($backgroundPath);
    Storage::disk('public')->assertMissing($signaturePath);
});

test('certificate artwork URLs are included in the public certificate view', function () {
    Storage::fake('public');
    $backgroundPath = 'certificates/designs/background.png';
    $signaturePath = 'certificates/designs/signature.png';
    Storage::disk('public')->put($backgroundPath, 'background');
    Storage::disk('public')->put($signaturePath, 'signature');
    $design = $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'background_image_path' => $backgroundPath,
        'signature_image_path' => $signaturePath,
    ]);

    expect($design->background_image_path)->toBe($backgroundPath);

    $this->actingAs($this->owner)
        ->get(route('events.certificates.index', $this->event))
        ->assertInertia(fn (Assert $page) => $page
            ->component('events/certificates/index')
            ->where('eventNavigation.id', $this->event->id)
            ->where('eventNavigation.can_edit', true)
            ->where('design.signer_font', 'cursive')
            ->where('design.background_image_url', Storage::disk('public')->url($backgroundPath))
            ->where('design.signature_image_url', Storage::disk('public')->url($signaturePath)),
        );
});

test('certificate design uploads reject unsupported image formats', function () {
    Storage::fake('public');

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'background_image' => UploadedFile::fake()->create('background.svg', 10, 'image/svg+xml'),
        ])
        ->assertSessionHasErrors('background_image');
});

test('certificate design rejects unsupported font choices', function () {
    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'title_font' => 'papyrus',
        ])
        ->assertSessionHasErrors('title_font');
});

test('saving a certificate design creates immutable design versions', function () {
    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), certificateDesignPayload())
        ->assertRedirect();

    $design = CertificateDesign::query()->whereBelongsTo($this->event)->firstOrFail();

    expect($design->status)
        ->toBe('active')
        ->and($design->versions()->count())
        ->toBe(1)
        ->and($design->versions()->firstOrFail()->design_configuration['title'])
        ->toBe('Certificate of Achievement');

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'title' => 'Updated Certificate Title',
        ])
        ->assertRedirect();

    expect($design->fresh()->versions()->count())
        ->toBe(2)
        ->and($design->fresh()->versions()->reorder('version_number')->firstOrFail()->design_configuration['title'])
        ->toBe('Certificate of Achievement')
        ->and($design->fresh()->versions()->latest('version_number')->firstOrFail()->design_configuration['title'])
        ->toBe('Updated Certificate Title');
});

test('eligible attendees receive one certificate linked to an immutable design version', function () {
    $design = $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'design_name' => 'Attendance Certificate',
        'orientation' => 'landscape',
        'status' => 'active',
        'created_by' => $this->owner->id,
    ]);
    $registration = Registration::factory()->create([
        'event_id' => $this->event->id,
        'checked_in_at' => now(),
    ]);

    $service = app(EventCertificateService::class);
    $certificate = $service->issueIfEligible($this->event->fresh(), $registration, $this->owner);

    expect($certificate)
        ->not->toBeNull()
        ->and($certificate?->design_id)
        ->toBe($design->id)
        ->and($certificate?->design_version_id)
        ->not->toBeNull()
        ->and($certificate?->verification_token)
        ->toHaveLength(64)
        ->and($certificate?->issued_by)
        ->toBe($this->owner->id)
        ->and($design->fresh()->versions()->count())
        ->toBe(1);

    $duplicate = $service->issueIfEligible($this->event->fresh(), $registration->fresh(), $this->owner);

    expect($duplicate?->id)->toBe($certificate?->id);
    $this->assertDatabaseCount('certificates', 1);
});

test('public certificate rendering uses the issued design version after later edits', function () {
    $design = $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'design_name' => 'Attendance Certificate',
        'orientation' => 'landscape',
        'status' => 'active',
        'created_by' => $this->owner->id,
    ]);
    $registration = Registration::factory()->create([
        'event_id' => $this->event->id,
        'checked_in_at' => now(),
    ]);
    $certificate = app(EventCertificateService::class)
        ->issueIfEligible($this->event->fresh(), $registration, $this->owner);

    $design->update(['title' => 'A Later Design Title']);

    $this->get(route('certificates.show', $certificate?->identifier))
        ->assertInertia(fn (Assert $page) => $page
            ->component('certificates/show')
            ->where('certificate.title', 'Certificate of Achievement')
            ->where('certificate.accent_color', '#166534'),
        );
});

test('certificate placeholders resolve per attendee without changing the saved design', function () {
    $this->event->update([
        'title' => 'Community Summit',
        'venue' => 'Main Auditorium',
    ]);
    $elements = [[
        'id' => 'dynamic-message',
        'type' => 'text',
        'content' => '{{AttendeeName}} · {{EventName}} · {{CertificateNumber}}',
        'x' => 100,
        'y' => 100,
        'width' => 800,
        'height' => 60,
        'rotation' => 0,
        'zIndex' => 1,
        'style' => ['fontSize' => 24, 'color' => '#166534'],
    ]];
    $design = $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'status' => 'active',
        'created_by' => $this->owner->id,
        'design_configuration' => ['elements' => $elements],
    ]);
    $registration = Registration::factory()->create([
        'event_id' => $this->event->id,
        'name' => 'Sarah Johnson',
        'checked_in_at' => now(),
    ]);

    $certificate = app(EventCertificateService::class)
        ->issueIfEligible($this->event->fresh(), $registration, $this->owner);

    expect($design->fresh()->design_configuration['elements'][0]['content'])
        ->toBe('{{AttendeeName}} · {{EventName}} · {{CertificateNumber}}');

    $this->get(route('certificates.show', $certificate?->identifier))
        ->assertInertia(fn (Assert $page) => $page
            ->where('certificate.recipient_name', 'Sarah Johnson')
            ->where('certificate.event_title', 'Community Summit')
            ->where('certificate.elements.0.content', "Sarah Johnson · Community Summit · {$certificate?->identifier}"),
        );
});

test('certificate canvas elements and background color are persisted in the design configuration', function () {
    $elements = [[
        'id' => 'title-layer',
        'type' => 'text',
        'content' => 'Custom heading',
        'x' => 120,
        'y' => 80,
        'width' => 640,
        'height' => 80,
        'rotation' => 0,
        'zIndex' => 1,
        'style' => [
            'fontSize' => 42,
            'color' => '#123456',
        ],
    ]];

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'background_color' => '#f8fafc',
            'elements' => $elements,
        ])
        ->assertRedirect();

    $design = CertificateDesign::query()->whereBelongsTo($this->event)->firstOrFail();

    expect($design->background_color)
        ->toBe('#f8fafc')
        ->and($design->design_configuration['elements'])
        ->toBe($elements);
});

test('certificate recipients use configured eligibility and expose live directory statistics', function () {
    $design = $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'eligibility_mode' => 'checked_in',
        'status' => 'active',
        'created_by' => $this->owner->id,
    ]);
    $checkedIn = Registration::factory()->create([
        'event_id' => $this->event->id,
        'name' => 'Checked In Attendee',
        'checked_in_at' => now(),
    ]);
    $notCheckedIn = Registration::factory()->create([
        'event_id' => $this->event->id,
        'name' => 'Registered Attendee',
    ]);
    Registration::factory()->create([
        'event_id' => $this->event->id,
        'name' => 'Cancelled Attendee',
        'status' => 'cancelled',
    ]);
    $certificate = app(EventCertificateService::class)->issueIfEligible(
        $this->event->fresh(),
        $checkedIn,
        $this->owner,
    );

    $this->actingAs($this->owner)
        ->get(route('events.certificates.index', [
            'event' => $this->event,
            'status' => 'confirmed',
            'issuance' => 'pending',
        ]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('eligibleCount', 1)
            ->where('issuedCount', 1)
            ->where('recipientDirectory.total', 1)
            ->where('recipientDirectory.data.0.id', $notCheckedIn->id)
            ->where('recipientDirectory.data.0.eligibility_status', 'not_eligible')
            ->where('recipientDirectory.data.0.certificate_status', 'pending'),
        );

    expect($certificate)->not->toBeNull()
        ->and($design->fresh()->eligibility_mode)->toBe('checked_in');

    $this->actingAs($this->owner)
        ->put(route('events.certificates.update', $this->event), [
            ...certificateDesignPayload(),
            'eligibility_mode' => 'all_registered',
        ])
        ->assertRedirect();

    expect(app(EventCertificateService::class)->eligibleRegistrations(
        $this->event->fresh(),
        $design->fresh(),
    )->pluck('id')->all())->toContain($notCheckedIn->id);
});

test('organizers can issue, reissue, revoke, and bulk issue certificates safely', function () {
    $design = $this->event->certificateDesign()->create([
        ...certificateDesignPayload(),
        'eligibility_mode' => 'checked_in',
        'status' => 'active',
        'created_by' => $this->owner->id,
    ]);
    $first = Registration::factory()->create(['event_id' => $this->event->id, 'checked_in_at' => now()]);
    $second = Registration::factory()->create(['event_id' => $this->event->id, 'checked_in_at' => now()]);

    $firstIssue = $this->actingAs($this->owner)
        ->post(route('events.certificates.recipients.issue', [$this->event, $first]));
    $firstIssue->assertRedirect();

    $certificate = $first->fresh()->certificate;
    expect($certificate)->not->toBeNull();

    $this->actingAs($this->owner)
        ->post(route('events.certificates.recipients.issue', [$this->event, $first]))
        ->assertSessionHasErrors('certificate');

    $this->actingAs($this->owner)
        ->post(route('events.certificates.reissue', [$this->event, $certificate]))
        ->assertRedirect();

    $history = $first->fresh()->certificates()->orderBy('id')->get();
    expect($history)->toHaveCount(2)
        ->and($history[0]->status)->toBe('reissued')
        ->and($history[1]->status)->toBe('issued')
        ->and($history[1]->reissued_from_id)->toBe($history[0]->id);

    $active = $history[1];
    $this->actingAs($this->owner)
        ->post(route('events.certificates.revoke', [$this->event, $active]), ['reason' => 'Attendance record corrected.'])
        ->assertRedirect();

    expect($active->fresh()->status)->toBe('revoked')
        ->and($active->fresh()->revocation_reason)->toBe('Attendance record corrected.');

    $this->get(route('certificates.show', $active->identifier))->assertNotFound();

    $this->actingAs($this->owner)
        ->post(route('events.certificates.issue', $this->event), [
            'registration_ids' => [$first->id, $second->id],
        ])
        ->assertRedirect();

    expect($second->fresh()->certificate)->not->toBeNull()
        ->and($first->fresh()->certificates()->where('status', 'issued')->count())->toBe(1)
        ->and($design->fresh()->versions()->count())->toBeGreaterThanOrEqual(1);
});
