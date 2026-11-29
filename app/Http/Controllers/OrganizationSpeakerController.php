<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSpeakerRequest;
use App\Http\Requests\UpdateSpeakerRequest;
use App\Models\Speaker;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

class OrganizationSpeakerController extends Controller
{
    public function index(Request $request): Response
    {
        $speakers = Speaker::query()
            ->where('organization_id', $request->user()->organization_id)
            ->withCount('sessions')
            ->with([
                'sessions' => fn ($query) => $query
                    ->with('event:id,title,timezone')
                    ->orderBy('day_date')
                    ->orderBy('starts_at'),
            ])
            ->orderBy('name')
            ->get();

        return Inertia::render('organization/speakers', [
            'speakers' => $speakers
                ->map(fn (Speaker $speaker): array => [
                    ...$speaker->profileData(),
                    'sessions_count' => $speaker->sessions_count,
                    'sessions' => $speaker->sessions
                        ->map(fn ($session): array => [
                            'event_id' => $session->event_id,
                            'event_title' => $session->event->title,
                            'schedule_url' => route('events.schedule.edit', $session->event_id),
                            'title' => $session->title,
                            'description' => $session->description,
                            'day_date' => $session->day_date->toDateString(),
                            'starts_at' => $session->starts_at->toIso8601String(),
                            'timezone' => $session->event->timezone,
                        ])
                        ->all(),
                ])
                ->all(),
            'permissions' => [
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'manageEventFeatures' => true,
                'viewAnalytics' => $request->user()->hasOrganizationPermission('view_analytics'),
            ],
        ]);
    }

    public function store(StoreSpeakerRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $photo = $request->file('photo');
        unset($data['photo']);

        if ($photo !== null) {
            $photoPath = $photo->store('speakers', 'public');

            if (! is_string($photoPath)) {
                throw new RuntimeException('The speaker profile photo could not be stored.');
            }

            $data['photo_path'] = $photoPath;
        }

        $request->user()->organization->speakers()->create($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Speaker profile created.']);

        return back();
    }

    public function update(UpdateSpeakerRequest $request, Speaker $speaker): RedirectResponse
    {
        $data = $request->validated();
        $photo = $request->file('photo');
        $removePhoto = (bool) ($data['remove_photo'] ?? false);
        unset($data['photo'], $data['remove_photo']);

        $oldPhotoPath = $speaker->photo_path;

        if ($photo !== null) {
            $photoPath = $photo->store('speakers', 'public');

            if (! is_string($photoPath)) {
                throw new RuntimeException('The speaker profile photo could not be stored.');
            }

            $data['photo_path'] = $photoPath;
        } elseif ($removePhoto) {
            $data['photo_path'] = null;
        }

        $speaker->update($data);

        if ($oldPhotoPath !== null && ($photo !== null || $removePhoto)) {
            Storage::disk('public')->delete($oldPhotoPath);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Speaker profile updated.']);

        return back();
    }

    public function destroy(Request $request, Speaker $speaker): RedirectResponse
    {
        abort_unless($speaker->organization_id === $request->user()->organization_id, 404);

        if ($speaker->sessions()->exists()) {
            return back()->withErrors([
                'speaker' => 'Unassign this speaker from all sessions before deleting the profile.',
            ]);
        }

        $photoPath = $speaker->photo_path;
        $speaker->delete();

        if ($photoPath !== null) {
            Storage::disk('public')->delete($photoPath);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Speaker profile deleted.']);

        return back();
    }
}
