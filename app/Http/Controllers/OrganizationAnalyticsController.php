<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Registration;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationAnalyticsController extends Controller
{
    public function index(Request $request): Response
    {
        $organization = $request->user()->organization;
        $events = $organization->events();
        $registrations = Registration::query()
            ->whereHas('event', fn ($query) => $query->where('organization_id', $organization->id));

        return Inertia::render('organization/analytics', [
            'summary' => [
                'events' => (clone $events)->count(),
                'publishedEvents' => (clone $events)->where('status', 'published')->count(),
                'draftEvents' => (clone $events)->where('status', 'draft')->count(),
                'members' => $organization->users()->count(),
                'departments' => $organization->departments()->count(),
                'registrations' => (clone $registrations)->count(),
                'checkedIn' => (clone $registrations)->whereNotNull('checked_in_at')->count(),
            ],
            'recentEvents' => $organization->events()
                ->withCount('registrations')
                ->latest()
                ->limit(5)
                ->get(['id', 'title', 'status', 'starts_at']),
            'eventsByStatus' => Event::query()
                ->where('organization_id', $organization->id)
                ->selectRaw('status, count(*) as total')
                ->groupBy('status')
                ->orderBy('status')
                ->get(),
            'permissions' => [
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'viewAnalytics' => true,
            ],
        ]);
    }
}
