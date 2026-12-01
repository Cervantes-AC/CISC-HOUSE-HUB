<?php

namespace App\Providers;

use App\Enums\UserRole;
use App\Models\User;
use Dedoc\Scramble\Scramble;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Connection;
use Illuminate\Database\Events\ConnectionEstablished;
use Illuminate\Database\Events\StatementPrepared;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use SplObjectStorage;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // The docs are served at /api/docs (see boot) instead of Scramble's /docs/api.
        Scramble::ignoreDefaultRoutes();
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // B7: the API documentation is public, so Scramble's local-only gate is opened.
        Scramble::registerUiRoute('api/docs');
        Scramble::registerJsonSpecificationRoute('api/docs.json');
        Scramble::configure()->routes(fn (Route $route) => Str::startsWith($route->uri, 'api/')
            && ! Str::startsWith($route->uri, 'api/docs'));
        Gate::define('viewApiDocs', fn (?User $user = null) => true);

        // Reports (Module 8, backend.md §4.6/§7.2): admins full, faculty
        // "approved reports" (staff aggregate reads), officers scoped to
        // their own house in the controllers; students get their own
        // permitted information through the regular resource endpoints,
        // not the reporting surface.
        Gate::define('viewReports', function (User $actor): bool {
            return in_array($actor->role, [UserRole::Admin, UserRole::HouseOfficer, UserRole::Faculty], true);
        });

        // Limiters run before validation, so the email may not be text yet.
        $emailKey = static function (Request $request): string {
            $email = $request->input('email');

            return (is_string($email) ? strtolower($email) : '').'|'.$request->ip();
        };

        // Login is abuse-prone: five attempts per minute per email + IP
        // (constraints.md §5 "rate-limit login").
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(5)->by($emailKey($request)));

        // Self-service registration and password resets are abuse-prone too
        // (constraints.md §5): five attempts per minute per IP / email.
        // Changing a password proves the old one, so guessing it is limited per account.
        RateLimiter::for('password-change', fn (Request $request) => Limit::perMinute(5)->by((string) ($request->user()?->id ?? $request->ip())));

        RateLimiter::for('ai-summary', fn (Request $request) => Limit::perMinute(6)->by((string) ($request->user()?->id ?? $request->ip())));
        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));

        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute(5)->by($emailKey($request)));

        // Password-reset emails must link to the SPA (the API has no reset
        // screen of its own). The token is valid per config/auth.php (60 min).
        ResetPassword::createUrlUsing(function (User $user, #[\SensitiveParameter] string $token): string {
            $base = rtrim((string) config('app.frontend_url'), '/');

            return $base.'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]);
        });

        // QR verification is abuse-prone (constraints.md §5): 10 attempts per
        // minute per user, keyed by IP too so shared accounts can't bypass it.
        RateLimiter::for('check-in', function (Request $request) {
            return Limit::perMinute(10)->by(($request->user()?->id ?? 'guest').'|'.$request->ip());
        });

        // Sensitive user-administration mutations are rate-limited per actor
        // (D-20): 30/min keyed by the acting user id, so a compromised admin
        // session cannot mass-create or mass-flip accounts.
        RateLimiter::for('user-admin', function (Request $request) {
            return Limit::perMinute(30)->by((string) ($request->user()?->id ?? 'guest'));
        });

        // The app stores UTC (APP_TIMEZONE=UTC) but a locally hosted
        // PostgreSQL session inherits the server timezone (Asia/Manila).
        // Laravel writes timestamps without an offset, so timestamptz input
        // would be interpreted as +08:00 — pin every session to UTC so
        // stored instants and now() comparisons stay consistent.
        //
        // ConnectionEstablished alone cannot carry that guarantee: it is
        // dispatched once per connection by DatabaseManager at the moment the
        // PDO handle is created, and with SESSION_DRIVER/CACHE_STORE set to
        // "database" the store opens that connection during an earlier
        // bootstrapper — before this provider's boot() has registered the
        // listener. The event then fires into an empty listener list, the pin
        // is skipped, and every write on that connection lands eight hours off.
        //
        // StatementPrepared runs inside Connection::run(), immediately before
        // the first statement on any connection is executed, so it holds
        // whatever the bootstrap order was. Connections are tracked by object
        // identity, making the extra round trip a per-connection cost rather
        // than a per-query one, and both paths share the registry so a
        // connection is never pinned twice.
        $pinned = new SplObjectStorage;

        Event::listen(function (ConnectionEstablished $event) use ($pinned): void {
            if ($event->connection->getDriverName() === 'pgsql') {
                $this->pinToUtc($event->connection, $pinned);
            }
        });

        Event::listen(function (StatementPrepared $event) use ($pinned): void {
            if ($event->connection->getDriverName() === 'pgsql') {
                $this->pinToUtc($event->connection, $pinned);
            }
        });
    }

    /**
     * Force the session timezone once per connection, so an offset-less
     * timestamp written by the query builder is read by PostgreSQL as UTC
     * rather than as server-local time.
     */
    private function pinToUtc(Connection $connection, SplObjectStorage $pinned): void
    {
        if ($pinned->contains($connection)) {
            return;
        }

        $pinned->attach($connection);

        $connection->statement("SET TIME ZONE 'UTC'");
    }
}
