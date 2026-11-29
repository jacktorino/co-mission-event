<?php

namespace App\Http\Middleware;

use App\Models\Event;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureEventPermission
{
    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $event = $request->route('event');

        abort_unless(
            $event instanceof Event && $request->user()?->canManageEvent($event, $permission),
            Response::HTTP_FORBIDDEN,
        );

        return $next($request);
    }
}
