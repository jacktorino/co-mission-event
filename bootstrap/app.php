<?php

use App\Http\Middleware\ApplyDemoRoleContext;
use App\Http\Middleware\EnsureEventPermission;
use App\Http\Middleware\EnsureOrganizationPermission;
use App\Http\Middleware\EnsureOrganizationSetup;
use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);
        $middleware->alias([
            'organization.setup' => EnsureOrganizationSetup::class,
            'organization.permission' => EnsureOrganizationPermission::class,
            'event.permission' => EnsureEventPermission::class,
            'platform.admin' => EnsurePlatformAdmin::class,
        ]);

        $middleware->web(append: [
            HandleAppearance::class,
            ApplyDemoRoleContext::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (HttpExceptionInterface $exception, Request $request) {
            if ($exception->getStatusCode() !== 403
                || ($request->expectsJson() && ! $request->header('X-Inertia'))) {
                return null;
            }

            return Inertia::render('errors/403', [
                'message' => 'You do not have permission to view this page.',
            ])->toResponse($request)->setStatusCode(403);
        });
    })->create();
