<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOrganizationDepartmentRequest;
use App\Http\Requests\UpdateOrganizationDepartmentRequest;
use App\Models\Department;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationDepartmentController extends Controller
{
    public function index(Request $request): Response
    {
        $organization = $request->user()->organization;

        return Inertia::render('organization/departments', [
            'departments' => $organization->departments()
                ->withCount('users')
                ->orderBy('name')
                ->get(['id', 'name', 'description']),
            'permissions' => [
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => true,
                'manageEventFeatures' => $request->user()->hasOrganizationPermission('manage_event_features'),
                'viewAnalytics' => $request->user()->hasOrganizationPermission('view_analytics'),
            ],
        ]);
    }

    public function store(StoreOrganizationDepartmentRequest $request): RedirectResponse
    {
        $request->user()->organization->departments()->create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Department created.']);

        return back();
    }

    public function update(
        UpdateOrganizationDepartmentRequest $request,
        Department $department,
    ): RedirectResponse {
        abort_unless(
            $department->organization_id === $request->user()->organization_id,
            404,
        );

        $department->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Department updated.']);

        return back();
    }

    public function destroy(Request $request, Department $department): RedirectResponse
    {
        abort_unless($department->organization_id === $request->user()->organization_id, 404);

        $department->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Department deleted.']);

        return back();
    }
}
