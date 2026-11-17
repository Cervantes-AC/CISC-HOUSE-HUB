<?php

use App\Http\Middleware\EnsureDesktopPermission;
use App\Http\Middleware\EnsureDesktopToken;
use App\Support\ApiResponse;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        // All routes/api.php routes resolve under the /api/v1 prefix.
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Sanctum SPA cookie authentication: makes first-party frontend
        // requests stateful (session + CSRF) while keeping token auth for
        // desktop/mobile clients. Stateful domains come from config/sanctum.
        $middleware->statefulApi();
        $middleware->alias([
            'desktop.token' => EnsureDesktopToken::class,
            'desktop.permission' => EnsureDesktopPermission::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Render a consistent JSON envelope for API requests, and never leak
        // internal exception details (class name, message, trace) in
        // production — the generic 500 message is returned instead.
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->expectsJson() || ! $request->is('api/*')) {
                return null; // let Laravel's default handling apply elsewhere
            }

            if ($e instanceof NotFoundHttpException) {
                return ApiResponse::notFound('The requested resource does not exist.');
            }

            if ($e instanceof HttpExceptionInterface) {
                return ApiResponse::error(
                    $e->getMessage() !== '' ? $e->getMessage() : 'Request failed.',
                    $e->getStatusCode(),
                );
            }

            // Unhandled server errors: hide details unless debugging is on.
            if (! config('app.debug')) {
                report($e);

                return ApiResponse::error('Internal server error.', 500);
            }

            return null; // in local/debug, fall back to Laravel's verbose output
        });
    })->create();
