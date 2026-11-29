<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateOrganizationRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationController extends Controller
{
    public function index(Request $request): Response
    {
        $organization = $request->user()->organization;

        return Inertia::render('organization/index', [
            'organization' => [
                'id' => $organization->id,
                'name' => $organization->name,
                'description' => $organization->description,
                'website' => $organization->website,
                'phone' => $organization->phone,
                'primary_color' => $organization->primary_color,
                'logo_url' => $organization->logo_path
                    ? Storage::disk('public')->url($organization->logo_path)
                    : null,
            ],
            'permissions' => [
                'manageProfile' => $request->user()->hasOrganizationPermission('manage_profile'),
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'manageEventFeatures' => $request->user()->hasOrganizationPermission('manage_event_features'),
                'viewAnalytics' => $request->user()->hasOrganizationPermission('view_analytics'),
            ],
        ]);
    }

    public function update(UpdateOrganizationRequest $request): RedirectResponse
    {
        $organization = $request->user()->organization;
        $data = $request->validated();
        $oldLogoPath = $organization->logo_path;
        $newLogoPath = null;
        $removeLogo = $data['remove_logo'] ?? false;

        unset($data['logo'], $data['remove_logo']);

        if ($request->hasFile('logo')) {
            $newLogoPath = $request->file('logo')->store('organization-logos', 'public');
            $data['logo_path'] = $newLogoPath;
        } elseif ($removeLogo) {
            $data['logo_path'] = null;
        }

        $organization->update($data);

        if ($oldLogoPath !== null && ($newLogoPath !== null || $removeLogo)) {
            Storage::disk('public')->delete($oldLogoPath);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Organization profile updated.']);

        return back();
    }
}
