<?php

namespace App\Providers;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Events\ConnectionEstablished;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Reports (Module 8, backend.md §4.6/§7.2): admins full, faculty
        // "approved reports" (staff aggregate reads), officers scoped to
        // their own house in the controllers; students get their own
        // permitted information through the regular resource endpoints,
        // not the reporting surface.
        Gate::define('viewReports', function (User $actor): bool {
            return in_array($actor->role, [UserRole::Admin, UserRole::HouseOfficer, UserRole::Faculty], true);
        });

        // Login is abuse-prone: five attempts per minute per email + IP
        // (constraints.md §5 "rate-limit login").
        RateLimiter::for('login', function (Request $request) {
            $key = strtolower((string) $request->input('email')).'|'.$request->ip();

            return Limit::perMinute(5)->by($key);
        });

        // QR verification is abuse-prone (constraints.md §5): 10 attempts per
        // minute per user, keyed by IP too so shared accounts can't bypass it.
        RateLimiter::for('check-in', function (Request $request) {
            return Limit::perMinute(10)->by(($request->user()?->id ?? 'guest').'|'.$request->ip());
        });

        // The app stores UTC (APP_TIMEZONE=UTC) but a locally hosted
        // PostgreSQL session inherits the server timezone (Asia/Manila).
        // Laravel writes timestamps without an offset, so timestamptz input
        // would be interpreted as +08:00 — pin every session to UTC so
        // stored instants and now() comparisons stay consistent.
        Event::listen(function (ConnectionEstablished $event) {
            if ($event->connection->getDriverName() === 'pgsql') {
                $event->connection->statement("SET TIME ZONE 'UTC'");
            }
        });
    }
}
