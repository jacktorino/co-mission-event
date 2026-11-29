<?php

use App\Models\CertificateDesign;
use App\Models\Event;
use App\Models\User;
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
