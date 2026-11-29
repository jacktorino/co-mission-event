<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureOrganizationSetup
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null) {
            return $next($request);
        }

        if ($request->routeIs('organization.invitations.show', 'organization.invitations.accept')) {
            return $next($request);
        }

        if ($user->organization_id === null) {
            if ($user->isPlatformAdmin()) {
                return redirect()->route('platform.users.index');
            }

            if ($request->routeIs('organization.setup.*')) {
                return $next($request);
            }

            return redirect()->route('organization.setup.show');
        }

        if ($request->routeIs('organization.setup.show', 'organization.setup.store')) {
            return redirect()->route('dashboard');
        }

        return $next($request);
    }
}
