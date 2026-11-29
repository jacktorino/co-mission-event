<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreVenueRequest;
use App\Http\Requests\UpdateVenueRequest;
use App\Models\Venue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

class OrganizationVenueController extends Controller
{
    public function index(Request $request): Response
    {
        $venues = Venue::query()
            ->where('organization_id', $request->user()->organization_id)
            ->withCount(['events', 'sessions'])
            ->orderBy('name')
            ->get();

        return Inertia::render('organization/venues', [
            'venues' => $venues
                ->map(fn (Venue $venue): array => $venue->managementData())
                ->all(),
            'permissions' => [
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'manageEventFeatures' => true,
                'viewAnalytics' => $request->user()->hasOrganizationPermission('view_analytics'),
            ],
        ]);
    }

    public function store(StoreVenueRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $mapImage = $request->file('map_image');
        unset($data['map_image']);
        $data['facilities'] = $data['facilities'] ?? [];

        if ($mapImage !== null) {
            $mapImagePath = $mapImage->store('venues/maps', 'public');

            if (! is_string($mapImagePath)) {
                throw new RuntimeException('The venue map image could not be stored.');
            }

            $data['map_image_path'] = $mapImagePath;
        }

        $request->user()->organization->venues()->create($data);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Venue created.']);

        return back();
    }

    public function update(UpdateVenueRequest $request, Venue $venue): RedirectResponse
    {
        $data = $request->validated();
        $mapImage = $request->file('map_image');
        $removeMapImage = (bool) ($data['remove_map_image'] ?? false);
        unset($data['map_image'], $data['remove_map_image']);
        $data['facilities'] = $data['facilities'] ?? [];

        $oldMapImagePath = $venue->map_image_path;

        if ($mapImage !== null) {
            $mapImagePath = $mapImage->store('venues/maps', 'public');

            if (! is_string($mapImagePath)) {
                throw new RuntimeException('The venue map image could not be stored.');
            }

            $data['map_image_path'] = $mapImagePath;
        } elseif ($removeMapImage) {
            $data['map_image_path'] = null;
        }

        $venue->update($data);

        if ($oldMapImagePath !== null && ($mapImage !== null || $removeMapImage)) {
            Storage::disk('public')->delete($oldMapImagePath);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Venue updated.']);

        return back();
    }

    public function destroy(Request $request, Venue $venue): RedirectResponse
    {
        abort_unless($venue->organization_id === $request->user()->organization_id, 404);

        if ($venue->events()->exists() || $venue->sessions()->exists()) {
            return back()->withErrors([
                'venue' => 'Remove this venue from all events and sessions before deleting it.',
            ]);
        }

        $mapImagePath = $venue->map_image_path;
        $venue->delete();

        if ($mapImagePath !== null) {
            Storage::disk('public')->delete($mapImagePath);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Venue deleted.']);

        return back();
    }
}
