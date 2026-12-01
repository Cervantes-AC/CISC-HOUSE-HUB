<?php

use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Middleware\AddStandardErrorBody;
use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\EnsureDesktopPermission;
use App\Http\Middleware\EnsureDesktopToken;
use App\Http\Middleware\LogApiRequest;
use App\Http\Middleware\RejectArrayQuery;
use App\Http\Middleware\RestrictMobileAccess;
use App\Support\ApiResponse;
use App\Support\ValidationStatus;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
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
        // B8: deployment health check at the unversioned path.
        then: function (): void {
            Route::middleware('api')->get('api/health', HealthController::class);
        },
    )
    // Module 9: event reminders run hourly (deployments add the standard
    // `schedule:run` cron entry; nothing is queued off this app).
    ->withSchedule(function (Schedule $schedule): void {
        $schedule->command('notifications:event-reminders')->hourly()->withoutOverlapping();
        $schedule->command('sanctum:prune-expired --hours=24')->daily();
    })
    ->withMiddleware(function (Middleware $middleware): void {
        // Sanctum SPA cookie authentication: makes first-party frontend
        // requests stateful (session + CSRF) while keeping token auth for
        // desktop/mobile clients. Stateful domains come from config/sanctum.
        $middleware->statefulApi();
        // Global, so they also see errors raised before a route is matched.
        $middleware->append([LogApiRequest::class, AddStandardErrorBody::class]);
        $middleware->api(append: [RejectArrayQuery::class]);

        // D-06: revoke an established session the moment its account is
        // deactivated/suspended. Applied to the authenticated API group in
        // routes/api.php via the `active` alias.
        $middleware->alias([
            'active' => EnsureAccountIsActive::class,
            // Mobile: students and officers only, and read-only; see RestrictMobileAccess.
            'mobile.access' => RestrictMobileAccess::class,
            // Desktop app (from the desktop branch).
            'desktop.token' => EnsureDesktopToken::class,
            'desktop.permission' => EnsureDesktopPermission::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Every /api/* request answers in JSON. Without this, an unauthenticated
        // request without an Accept header is redirected to the web `login`
        // route — which this API-only app does not define — and surfaces as a
        // 500 HTML page the SPA cannot parse.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Render a consistent JSON envelope for API requests, and never leak
        // internal exception details (class name, message, trace) in
        // production — the generic 500 message is returned instead.
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null; // let Laravel's default handling apply elsewhere
            }

            // A status set on purpose (anything but the default 422) is kept.
            if ($e instanceof ValidationException && $e->status === 422) {
                $e->status = ValidationStatus::for($e);
            }

            // This callback runs before Laravel renders these itself; without
            // the pass-through they become 500s when debug is off.
            if ($e instanceof AuthenticationException
                || $e instanceof ValidationException
                || $e instanceof HttpResponseException) {
                return null;
            }

            if ($e instanceof NotFoundHttpException) {
                return ApiResponse::notFound('The requested resource does not exist.');
            }

            // A concurrent request won a race that validation could not see.
            if ($e instanceof UniqueConstraintViolationException) {
                return ApiResponse::conflict('That record already exists. Reload and try again.');
            }

            // SQLSTATE class 22 (data exception): an unparseable date or an
            // out-of-range number reached the database.
            if ($e instanceof QueryException && str_starts_with((string) ($e->errorInfo[0] ?? ''), '22')) {
                return ApiResponse::error('One of the values sent is not valid.', 400);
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
