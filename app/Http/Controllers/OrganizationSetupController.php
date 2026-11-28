<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOrganizationRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationSetupController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        if ($request->user()->organization_id !== null) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('organization/setup');
    }

    public function store(StoreOrganizationRequest $request): RedirectResponse
    {
        $user = $request->user();
        $name = $request->validated('name');

        DB::transaction(function () use ($user, $name): void {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            abort_if($lockedUser->organization_id !== null, 409, 'This account already has an organization.');

            $organization = Organization::create([
                'name' => $name,
                'slug' => Str::slug($name).'-'.Str::lower(Str::random(6)),
            ]);

            $lockedUser->forceFill([
                'organization_id' => $organization->id,
                'organization_role' => 'owner',
                'organization_permissions' => Organization::PERMISSIONS,
            ])->save();

            Event::query()
                ->where('organizer_id', $lockedUser->id)
                ->whereNull('organization_id')
                ->update(['organization_id' => $organization->id]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Organization created.']);

        return redirect()->route('dashboard');
    }
}
