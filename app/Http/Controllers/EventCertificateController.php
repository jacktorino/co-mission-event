<?php

namespace App\Http\Controllers;

use App\Http\Requests\RevokeEventCertificateRequest;
use App\Http\Requests\UpdateEventCertificateDesignRequest;
use App\Models\Certificate;
use App\Models\CertificateDesign;
use App\Models\CertificateDesignVersion;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\EventCertificateService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class EventCertificateController extends Controller
{
    public function index(
        Request $request,
        Event $event,
        EventCertificateService $certificates,
    ): Response {
        $this->ensureEventIsManageable($request, $event);
        $design = $event->certificateDesign()->first();
        if ($design === null) {
            $design = new CertificateDesign;
        }
        $filters = $this->recipientFilters($request);
        $directory = $this->recipientDirectory($event, $design, $filters, $certificates);
        $eligibleCount = $certificates->eligibleRegistrations($event, $design)->count();
        $registeredCount = $event->registrations()->where('status', 'confirmed')->count();
        $pendingCount = $certificates->eligibleRegistrations($event, $design)
            ->whereDoesntHave('certificate')
            ->count();

        return Inertia::render('events/certificates/index', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'design' => [
                'design_name' => $design->design_name ?? 'Certificate of Attendance',
                'orientation' => $design->orientation ?? 'landscape',
                'status' => $design->status ?? 'draft',
                'current_version' => $design->versions()->max('version_number'),
                'enabled' => $design->enabled ?? false,
                'eligibility_mode' => $certificates->eligibilityMode($design),
                'template' => $design->template ?? 'classic',
                'title' => $design->title ?? 'Certificate of Attendance',
                'message' => $design->message ?? 'has successfully attended',
                'signer_name' => $design->signer_name ?? '',
                'signer_title' => $design->signer_title ?? '',
                'accent_color' => $design->accent_color ?? '#166534',
                'background_color' => is_array($design->design_configuration)
                    ? ($design->design_configuration['background_color'] ?? '#ffffff')
                    : '#ffffff',
                'elements' => is_array($design->design_configuration)
                    ? ($design->design_configuration['elements'] ?? [])
                    : [],
                'title_font' => $design->title_font ?? 'sans',
                'name_font' => $design->name_font ?? 'serif',
                'body_font' => $design->body_font ?? 'sans',
                'signer_font' => $design->signer_font ?? 'sans',
                'background_image_url' => $design->background_image_path
                    ? Storage::disk('public')->url($design->background_image_path)
                    : null,
                'signature_image_url' => $design->signature_image_path
                    ? Storage::disk('public')->url($design->signature_image_path)
                    : null,
                'event_logo_url' => $design->event_logo_path
                    ? Storage::disk('public')->url($design->event_logo_path)
                    : null,
                'organization_logo_url' => $design->organization_logo_path
                    ? Storage::disk('public')->url($design->organization_logo_path)
                    : null,
                'decorative_artwork_url' => $design->decorative_artwork_path
                    ? Storage::disk('public')->url($design->decorative_artwork_path)
                    : null,
            ],
            'eligibleCount' => $eligibleCount,
            'issuedCount' => $event->certificates()->where('status', 'issued')->count(),
            'certificateStats' => [
                'registered' => $registeredCount,
                'eligible' => $eligibleCount,
                'issued' => $event->certificates()->where('status', 'issued')->count(),
                'pending' => $pendingCount,
            ],
            'certificateEligibilityModes' => $certificates->eligibilityModeDefinitions(),
            'recipientDirectory' => $directory,
            'recipientFilters' => $filters,
            'certificates' => $event->certificates()->where('status', 'issued')
                ->with('registration:id,name,email')
                ->latest('issued_at')
                ->limit(20)
                ->get()
                ->map(fn (Certificate $certificate): array => [
                    'id' => $certificate->id,
                    'identifier' => $certificate->identifier,
                    'issued_at' => $certificate->issued_at->toIso8601String(),
                    'name' => $certificate->registration->name,
                    'url' => route('certificates.show', $certificate->identifier),
                ]),
            'recipientFields' => $certificates->recipientFieldDefinitions(),
        ]);
    }

    public function update(
        UpdateEventCertificateDesignRequest $request,
        Event $event,
        EventCertificateService $certificates,
    ): RedirectResponse {
        $design = $event->certificateDesign()->firstOrNew();
        $validated = $request->safe()->only([
            'design_name',
            'orientation',
            'enabled',
            'eligibility_mode',
            'template',
            'title',
            'message',
            'signer_name',
            'signer_title',
            'accent_color',
            'background_color',
            'title_font',
            'name_font',
            'body_font',
            'signer_font',
        ]);
        $previousBackgroundPath = $design->background_image_path;
        $previousSignaturePath = $design->signature_image_path;
        $previousAssetPaths = [
            'event_logo_path' => $design->event_logo_path,
            'organization_logo_path' => $design->organization_logo_path,
            'decorative_artwork_path' => $design->decorative_artwork_path,
        ];

        foreach ([
            'background_image' => 'background_image_path',
            'signature_image' => 'signature_image_path',
            'event_logo' => 'event_logo_path',
            'organization_logo' => 'organization_logo_path',
            'decorative_artwork' => 'decorative_artwork_path',
        ] as $uploadField => $pathField) {
            if ($request->hasFile($uploadField)) {
                $validated[$pathField] = $request->file($uploadField)->store('certificates/designs', 'public');
            } elseif ($request->boolean('remove_'.str_replace('_path', '', $pathField))) {
                $validated[$pathField] = null;
            }
        }

        $design->fill($validated);
        $design->event()->associate($event);
        $design->design_name ??= $event->title.' Certificate';
        $design->orientation ??= 'landscape';
        $design->background_color ??= '#ffffff';
        $design->status = $design->enabled ? 'active' : 'draft';
        if ($design->created_by === null && $request->user() !== null) {
            $design->created_by = $request->user()->id;
        }
        $design->design_configuration = $certificates->snapshot($design);
        if ($request->has('elements')) {
            $configuration = $design->design_configuration;
            $configuration['elements'] = $request->input('elements', []);
            $design->design_configuration = $configuration;
        }
        $design->save();
        $certificates->createVersion($design, $request->user());

        $assetPaths = [
            [$previousBackgroundPath, $design->background_image_path],
            [$previousSignaturePath, $design->signature_image_path],
            [$previousAssetPaths['event_logo_path'], $design->event_logo_path],
            [$previousAssetPaths['organization_logo_path'], $design->organization_logo_path],
            [$previousAssetPaths['decorative_artwork_path'], $design->decorative_artwork_path],
        ];

        foreach ($assetPaths as [$previousPath, $currentPath]) {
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
        $actor = $request->user() instanceof User ? $request->user() : null;

        $created = 0;
        $certificates->eligibleRegistrations($event, $event->certificateDesign)
            ->with('certificate')
            ->orderBy('id')
            ->chunkById(200, function ($registrations) use ($event, $certificates, $actor, &$created): void {
                foreach ($registrations as $registration) {
                    if ($registration->certificate === null) {
                        $issued = $certificates->issueIfEligible($event, $registration, $actor);
                        $created += $issued === null ? 0 : 1;
                    }
                }
            });

        return back()->with('success', "Issued {$created} new certificate(s) to eligible attendees.");
    }

    public function issueRecipient(
        Request $request,
        Event $event,
        Registration $registration,
        EventCertificateService $certificates,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $certificates->issue($event, $registration, $actor);

        return back()->with('success', "Certificate issued to {$registration->name}.");
    }

    public function issueBulk(
        Request $request,
        Event $event,
        EventCertificateService $certificates,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        abort_unless($event->certificateDesign?->enabled, 422, 'Enable certificates before issuing them.');

        $validated = $request->validate([
            'registration_ids' => ['nullable', 'array', 'max:1000'],
            'registration_ids.*' => ['integer'],
        ]);
        $ids = array_values(array_filter($validated['registration_ids'] ?? [], 'is_int'));
        $query = $certificates->eligibleRegistrations($event, $event->certificateDesign)
            ->whereDoesntHave('certificate')
            ->orderBy('id');
        if ($ids !== []) {
            $query->whereIn('registrations.id', $ids);
        }

        $results = ['requested' => 0, 'issued' => 0, 'skipped' => 0, 'failed' => 0];
        $failures = [];
        $query->chunkById(100, function ($registrations) use ($event, $certificates, $actor, &$results, &$failures): void {
            foreach ($registrations as $registration) {
                $results['requested']++;
                try {
                    $certificates->issue($event, $registration, $actor);
                    $results['issued']++;
                } catch (ValidationException $exception) {
                    $results['failed']++;
                    $failures[] = ['name' => $registration->name, 'message' => $exception->getMessage()];
                } catch (Throwable $exception) {
                    report($exception);
                    $results['failed']++;
                    $failures[] = ['name' => $registration->name, 'message' => 'Unexpected issuance error.'];
                }
            }
        });

        if ($ids !== []) {
            $results['skipped'] = count($ids) - $results['requested'];
        }

        $failureNames = collect($failures)->pluck('name')->implode(', ');
        Inertia::flash('toast', [
            'type' => $results['failed'] > 0 ? 'warning' : 'success',
            'message' => $failureNames === ''
                ? "Issued {$results['issued']} certificate(s) successfully."
                : "Issued {$results['issued']} certificate(s); {$results['failed']} failed: {$failureNames}",
        ]);

        return back();
    }

    public function reissueRecipient(
        Request $request,
        Event $event,
        Certificate $certificate,
        EventCertificateService $certificates,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($certificate->event_id === $event->id, 404);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        $registration = $certificate->registration()->firstOrFail();

        $certificates->reissue($event, $registration, $actor);

        return back()->with('success', "Certificate reissued to {$registration->name}.");
    }

    public function revokeCertificate(
        RevokeEventCertificateRequest $request,
        Event $event,
        Certificate $certificate,
        EventCertificateService $certificates,
    ): RedirectResponse {
        abort_unless($certificate->event_id === $event->id, 404);
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $certificates->revoke($event, $certificate, $actor, $request->validated('reason'));

        return back()->with('success', "Certificate {$certificate->identifier} was revoked.");
    }

    /** @return array{search: string, status: string, attendance: string, eligibility: string, issuance: string} */
    private function recipientFilters(Request $request): array
    {
        $filter = static function (string $key, array $allowed) use ($request): string {
            $value = $request->query($key);

            return is_string($value) && in_array($value, $allowed, true) ? $value : 'all';
        };

        $search = $request->query('search');

        return [
            'search' => is_string($search) ? mb_substr(trim($search), 0, 100) : '',
            'status' => $filter('status', ['all', 'confirmed', 'pending', 'waitlisted', 'cancelled']),
            'attendance' => $filter('attendance', ['all', 'attended', 'not_attended']),
            'eligibility' => $filter('eligibility', ['all', 'eligible', 'not_eligible']),
            'issuance' => $filter('issuance', ['all', 'issued', 'pending']),
        ];
    }

    /**
     * @param  array{search: string, status: string, attendance: string, eligibility: string, issuance: string}  $filters
     * @return LengthAwarePaginator<int, array{id: int, name: string, email: string, registration_status: string, registered_at: string|null, checked_in_at: string|null, attendance_status: string, eligibility_status: string, certificate_status: string, certificate_number: string|null, preview_url: string, issue_url: string|null, reissue_url: string|null, revoke_url: string|null}>
     */
    private function recipientDirectory(
        Event $event,
        CertificateDesign $design,
        array $filters,
        EventCertificateService $certificates,
    ): LengthAwarePaginator {
        $query = $event->registrations()
            ->with('certificate:id,registration_id,identifier,issued_at,status', 'certificates:id,registration_id,identifier,issued_at,status')
            ->select('registrations.*')
            ->distinct()
            ->orderBy('name');

        if ($filters['status'] === 'cancelled') {
            $query->whereNotIn('status', ['pending', 'confirmed', 'waitlisted']);
        } elseif ($filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if ($filters['attendance'] === 'attended') {
            $query->whereNotNull('checked_in_at');
        } elseif ($filters['attendance'] === 'not_attended') {
            $query->whereNull('checked_in_at');
        }

        if ($filters['search'] !== '') {
            $search = $filters['search'];
            $query->where(static function ($searchQuery) use ($search): void {
                $searchQuery->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $isEligible = static function ($query) use ($certificates, $design): void {
            $query->whereIn('status', ['confirmed']);
            if ($certificates->eligibilityMode($design) !== 'all_registered') {
                $query->whereNotNull('checked_in_at');
            }
        };

        if ($filters['eligibility'] === 'eligible') {
            $isEligible($query);
        } elseif ($filters['eligibility'] === 'not_eligible') {
            $query->where(static function ($notEligible) use ($certificates, $design): void {
                $notEligible->whereNotIn('status', ['confirmed']);
                if ($certificates->eligibilityMode($design) !== 'all_registered') {
                    $notEligible->orWhereNull('checked_in_at');
                }
            });
        }

        if ($filters['issuance'] === 'issued') {
            $query->whereHas('certificate');
        } elseif ($filters['issuance'] === 'pending') {
            $query->whereDoesntHave('certificate');
        }

        $paginator = $query->paginate(20)->withQueryString();
        $paginator->setCollection($paginator->getCollection()->map(function ($registration) use ($event, $design, $certificates): array {
            $eligible = $certificates->isRegistrationEligible($event, $registration, $design);
            $certificate = $registration->certificate;
            $latestHistorical = $registration->certificates->sortByDesc('issued_at')->first();
            $activeStatus = $certificate?->status;
            $historicalStatus = $latestHistorical?->status;
            $status = $activeStatus
                ?? ($historicalStatus === 'reissued' ? 'reissued' : ($historicalStatus === 'revoked' ? 'revoked' : 'pending'));

            return [
                'id' => $registration->id,
                'name' => $registration->name,
                'email' => $registration->email,
                'registration_status' => $registration->status,
                'registered_at' => $registration->registered_at?->toIso8601String(),
                'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
                'attendance_status' => $registration->checked_in_at === null ? 'not_attended' : 'attended',
                'eligibility_status' => $eligible ? 'eligible' : 'not_eligible',
                'certificate_status' => $status,
                'certificate_number' => ($certificate ?? $latestHistorical)?->identifier,
                'preview_url' => route('events.certificates.recipients.preview', [$event, $registration]),
                'issue_url' => $certificate === null && $eligible
                    ? route('events.certificates.recipients.issue', [$event, $registration])
                    : null,
                'reissue_url' => $certificate === null || $status !== 'issued'
                    ? null
                    : route('events.certificates.reissue', [$event, $certificate]),
                'revoke_url' => $certificate === null || $status !== 'issued'
                    ? null
                    : route('events.certificates.revoke', [$event, $certificate]),
            ];
        }));

        return $paginator;
    }

    public function show(Certificate $certificate, EventCertificateService $certificates): Response
    {
        abort_unless($certificate->status === 'issued', 404);
        $certificate->load(['event.certificateDesign', 'designVersion', 'registration']);
        $design = $certificate->event->certificateDesign;
        $version = $certificate->design_version_id === null
            ? null
            : CertificateDesignVersion::query()->find($certificate->design_version_id);
        $configuration = $version === null
            ? ($design === null ? [] : $certificates->snapshot($design))
            : $version->design_configuration;
        $configuration = $certificates->resolveConfiguration(
            $configuration,
            $certificate->event,
            $certificate->registration,
            $certificate,
        );
        $backgroundPath = $configuration['background_image_path'] ?? null;
        $signaturePath = $configuration['signature_image_path'] ?? null;

        return Inertia::render('certificates/show', [
            'certificate' => [
                'identifier' => $certificate->identifier,
                'issued_at' => $certificate->issued_at->toIso8601String(),
                'event_title' => $certificate->event->title,
                'event_date' => $certificate->event->starts_at
                    ->timezone($certificate->event->timezone)
                    ->toDateString(),
                'recipient_name' => $certificate->registration->name,
                'template' => $configuration['template'] ?? 'classic',
                'title' => $configuration['title'] ?? 'Certificate of Attendance',
                'message' => $configuration['message'] ?? 'has successfully attended',
                'signer_name' => $configuration['signer_name'] ?? null,
                'signer_title' => $configuration['signer_title'] ?? null,
                'accent_color' => $configuration['accent_color'] ?? '#166534',
                'background_color' => $configuration['background_color'] ?? '#ffffff',
                'elements' => is_array($configuration['elements'] ?? null)
                    ? $configuration['elements']
                    : [],
                'title_font' => $configuration['title_font'] ?? 'sans',
                'name_font' => $configuration['name_font'] ?? 'serif',
                'body_font' => $configuration['body_font'] ?? 'sans',
                'signer_font' => $configuration['signer_font'] ?? 'sans',
                'background_image_url' => is_string($backgroundPath) && $backgroundPath !== ''
                    ? Storage::disk('public')->url($backgroundPath)
                    : null,
                'signature_image_url' => is_string($signaturePath) && $signaturePath !== ''
                    ? Storage::disk('public')->url($signaturePath)
                    : null,
                'verification_url' => route('certificates.show', $certificate->identifier),
            ],
        ]);
    }

    public function previewRecipient(
        Request $request,
        Event $event,
        Registration $registration,
        EventCertificateService $certificates,
    ): Response {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($registration->event_id === $event->id, 404);

        $design = $event->certificateDesign;
        abort_unless($design !== null, 404);
        $configuration = $certificates->resolveConfiguration(
            $certificates->snapshot($design),
            $event,
            $registration,
            null,
        );

        return Inertia::render('certificates/show', [
            'certificate' => [
                'identifier' => 'PREVIEW',
                'issued_at' => now()->toIso8601String(),
                'event_title' => $event->title,
                'event_date' => $event->starts_at->timezone($event->timezone)->toDateString(),
                'recipient_name' => $registration->name,
                'template' => $configuration['template'] ?? 'classic',
                'title' => $configuration['title'] ?? 'Certificate of Attendance',
                'message' => $configuration['message'] ?? 'has successfully attended',
                'signer_name' => $configuration['signer_name'] ?? null,
                'signer_title' => $configuration['signer_title'] ?? null,
                'accent_color' => $configuration['accent_color'] ?? '#166534',
                'background_color' => $configuration['background_color'] ?? '#ffffff',
                'elements' => is_array($configuration['elements'] ?? null) ? $configuration['elements'] : [],
                'title_font' => $configuration['title_font'] ?? 'sans',
                'name_font' => $configuration['name_font'] ?? 'serif',
                'body_font' => $configuration['body_font'] ?? 'sans',
                'signer_font' => $configuration['signer_font'] ?? 'sans',
                'background_image_url' => is_string($configuration['background_image_path'] ?? null)
                    ? Storage::disk('public')->url($configuration['background_image_path'])
                    : null,
                'signature_image_url' => is_string($configuration['signature_image_path'] ?? null)
                    ? Storage::disk('public')->url($configuration['signature_image_path'])
                    : null,
                'verification_url' => route('events.certificates.index', $event),
            ],
            'is_preview' => true,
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
