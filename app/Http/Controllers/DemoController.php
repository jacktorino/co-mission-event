<?php

namespace App\Http\Controllers;

use App\Services\DemoEnvironmentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DemoController extends Controller
{
    public function index(DemoEnvironmentService $demo): Response
    {
        return Inertia::render('platform/demo-center', $demo->dashboard());
    }

    public function initialize(Request $request, DemoEnvironmentService $demo): RedirectResponse
    {
        abort_unless($request->user()?->isPlatformAdmin(), 403);
        $demo->initialize($request->user());

        return back()->with('success', 'Hackathon demo data is ready.');
    }

    public function reset(Request $request, DemoEnvironmentService $demo): RedirectResponse
    {
        abort_unless($request->user()?->isPlatformAdmin(), 403);
        $demo->reset();
        $request->session()->forget(['demo_role', 'demo_user_id', 'demo_original_user_id']);

        return back()->with('success', 'Hackathon demo data was reset.');
    }

    public function switchRole(Request $request, DemoEnvironmentService $demo): RedirectResponse
    {
        abort_unless($request->user()?->isPlatformAdmin(), 403);

        $validated = $request->validate([
            'role' => ['required', 'string', 'in:super_admin,organization_owner,event_organizer,event_staff,attendee'],
        ]);
        $role = $validated['role'];

        if ($role !== 'super_admin' && ! array_key_exists($role, $demo->roleUserIds())) {
            return back()->withErrors(['role' => 'Initialize the demo data before switching to this role.']);
        }

        $request->session()->put([
            'demo_role' => $role,
            'demo_user_id' => $role === 'super_admin' ? null : $demo->roleUserIds()[$role],
        ]);

        return $role === 'super_admin'
            ? redirect()->route('platform.demo-center.index')->with('success', "Demo role switched to {$role}.")
            : ($role === 'attendee' && $demo->attendeeEventSlug() !== null
                ? redirect()->route('events.show', ['event' => $demo->attendeeEventSlug()])->with('success', "Demo role switched to {$role}.")
                : redirect()->route('dashboard')->with('success', "Demo role switched to {$role}."));
    }

    public function exitRole(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isPlatformAdmin(), 403);
        $request->session()->forget(['demo_role', 'demo_user_id', 'demo_original_user_id']);

        return back()->with('success', 'Demo role context cleared.');
    }
}
