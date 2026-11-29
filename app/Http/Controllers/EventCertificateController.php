<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateEventCertificateDesignRequest;
use App\Models\Certificate;
use App\Models\Event;
use App\Services\EventCertificateService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class EventCertificateController extends Controller
{
    public function index(Request $request, Event $event): Response
    {
        $this->ensureEventIsManageable($request, $event);
        $design = $event->certificateDesign;
        $certificates = $event->certificates()
            ->with('registration:id,name,email')
            ->latest('issued_at')
            ->limit(100)
            ->get();
        $eligibleCount = $event->registrations()
            ->where('status', 'confirmed')
            ->whereNotNull('checked_in_at')
            ->count();

        return Inertia::render('events/certificates/index', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'design' => [
                'enabled' => $design?->enabled ?? false,
                'template' => $design?->template ?? 'classic',
                'title' => $design?->title ?? 'Certificate of Attendance',
                'message' => $design?->message ?? 'has successfully attended',
                'signer_name' => $design?->signer_name ?? '',
                'signer_title' => $design?->signer_title ?? '',
                'accent_color' => $design?->accent_color ?? '#166534',
                'title_font' => $design?->title_font ?? 'sans',
                'name_font' => $design?->name_font ?? 'serif',
                'body_font' => $design?->body_font ?? 'sans',
                'signer_font' => $design?->signer_font ?? 'sans',
                'title_font' => $design?->title_font ?? 'sans',
                'name_font' => $design?->name_font ?? 'serif',
                'body_font' => $design?->body_font ?? 'sans',
                'signer_font' => $design?->signer_font ?? 'sans',
                'background_image_url' => $design?->background_image_path
                    ? Storage::disk('public')->url($design->background_image_path)
                    : null,
                'signature_image_url' => $design?->signature_image_path
                    ? Storage::disk('public')->url($design->signature_image_path)
                    : null,
            ],
            'eligibleCount' => $eligibleCount,
            'issuedCount' => $event->certificates()->count(),
            'certificates' => $certificates->map(fn (Certificate $certificate): array => [
                'id' => $certificate->id,
                'identifier' => $certificate->identifier,
                'issued_at' => $certificate->issued_at->toIso8601String(),
                'name' => $certificate->registration->name,
                'url' => route('certificates.show', $certificate->identifier),
            ]),
        ]);
    }

    public function update(UpdateEventCertificateDesignRequest $request, Event $event): RedirectResponse
    {
        $design = $event->certificateDesign()->firstOrNew();
        $validated = $request->safe()->only([
            'enabled',
            'template',
            'title',
            'message',
            'signer_name',
            'signer_title',
            'accent_color',
            'title_font',
            'name_font',
            'body_font',
            'signer_font',
        ]);
        $previousBackgroundPath = $design->background_image_path;
        $previousSignaturePath = $design->signature_image_path;

        foreach ([
            'background_image' => 'background_image_path',
            'signature_image' => 'signature_image_path',
        ] as $uploadField => $pathField) {
            if ($request->hasFile($uploadField)) {
                $validated[$pathField] = $request->file($uploadField)->store('certificates/designs', 'public');
            } elseif ($request->boolean('remove_'.str_replace('_path', '', $pathField))) {
                $validated[$pathField] = null;
            }
        }

        $design->fill($validated);
        $design->event()->associate($event);
        $design->save();

        foreach ([
            [$previousBackgroundPath, $design->background_image_path],
            [$previousSignaturePath, $design->signature_image_path],
        ] as [$previousPath, $currentPath]) {
            if ($previousPath !== null && $previousPath !== $currentPath) {
                Storage::disk('public')->delete($previousPath);
            }
        }

        return back()->with('success', 'Certificate design saved.');
    }

    public function generate(
        Request $request,
        Event $event,
        EventCertificateService $certificates,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($event->certificateDesign?->enabled, 422, 'Enable certificates before issuing them.');

        $created = 0;
        $event->registrations()
            ->where('status', 'confirmed')
            ->whereNotNull('checked_in_at')
            ->with('certificate')
            ->orderBy('id')
            ->chunkById(200, function ($registrations) use ($event, $certificates, &$created): void {
                foreach ($registrations as $registration) {
                    if ($registration->certificate === null) {
                        $issued = $certificates->issueIfEligible($event, $registration);
                        $created += $issued === null ? 0 : 1;
                    }
                }
            });

        return back()->with('success', "Issued {$created} new certificate(s) to eligible attendees.");
    }

    public function show(Certificate $certificate): Response
    {
        $certificate->load(['event.certificateDesign', 'registration']);
        $design = $certificate->event->certificateDesign;

        return Inertia::render('certificates/show', [
            'certificate' => [
                'identifier' => $certificate->identifier,
                'issued_at' => $certificate->issued_at->toIso8601String(),
                'event_title' => $certificate->event->title,
                'event_date' => $certificate->event->starts_at
                    ->timezone($certificate->event->timezone)
                    ->toDateString(),
                'recipient_name' => $certificate->registration->name,
                'template' => $design?->template ?? 'classic',
                'title' => $design?->title ?? 'Certificate of Attendance',
                'message' => $design?->message ?? 'has successfully attended',
                'signer_name' => $design?->signer_name,
                'signer_title' => $design?->signer_title,
                'accent_color' => $design?->accent_color ?? '#166534',
                'background_image_url' => $design?->background_image_path
                    ? Storage::disk('public')->url($design->background_image_path)
                    : null,
                'signature_image_url' => $design?->signature_image_path
                    ? Storage::disk('public')->url($design->signature_image_path)
                    : null,
                'verification_url' => route('certificates.show', $certificate->identifier),
            ],
        ]);
    }

    private function ensureEventIsManageable(Request $request, Event $event): void
    {
        abort_unless(
            $request->user()?->isPlatformAdmin()
                || $request->user()?->organization_id === $event->organization_id,
            404,
        );
    }
}
