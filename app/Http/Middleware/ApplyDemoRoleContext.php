<?php

namespace App\Http\Middleware;

use App\Models\DemoDataset;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class ApplyDemoRoleContext
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('platform/*')) {
            $originalUserId = $request->session()->get('demo_original_user_id');
            $originalUser = is_numeric($originalUserId)
                ? User::query()->whereKey((int) $originalUserId)->first()
                : null;

            if ($originalUser instanceof User && $originalUser->isPlatformAdmin()) {
                Auth::setUser($originalUser);
                $request->setUserResolver(static fn (): User => $originalUser);
            }

            return $next($request);
        }

        $authenticatedUser = $request->user();
        $role = $request->session()->get('demo_role');
        $demoUserId = $request->session()->get('demo_user_id');

        if (! $authenticatedUser instanceof User
            || ! $authenticatedUser->isPlatformAdmin()
            || ! is_string($role)
            || $role === 'super_admin'
            || ! is_numeric($demoUserId)) {
            return $next($request);
        }

        $dataset = DemoDataset::query()->where('key', 'hackathon-demo')->first();
        $metadata = $dataset === null ? [] : ($dataset->metadata ?? []);
        $roleUserIds = $metadata['role_user_ids'] ?? [];

        if (! isset($roleUserIds[$role]) || (int) $roleUserIds[$role] !== (int) $demoUserId) {
            $request->session()->forget(['demo_role', 'demo_user_id']);

            return $next($request);
        }

        $demoUser = User::query()->find((int) $demoUserId);

        if (! $demoUser instanceof User) {
            $request->session()->forget(['demo_role', 'demo_user_id']);

            return $next($request);
        }

        $request->session()->put('demo_original_user_id', $authenticatedUser->id);
        Auth::setUser($demoUser);
        $request->setUserResolver(static fn (): User => $demoUser);

        return $next($request);
    }
}
