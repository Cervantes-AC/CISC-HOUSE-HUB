<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Rejects an established session whose account has since been deactivated or
 * suspended (audit finding A-2, decision D-06). `is_active` was previously
 * checked only at login, so a revoked user kept full API access until they
 * happened to log out. Registered on the authenticated API group so every
 * current and future route is covered; unauthenticated requests pass through
 * untouched (the surrounding `auth` middleware answers those with a 401).
 */
class EnsureAccountIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user !== null && ! $user->is_active) {
            // Terminate the compromised session and answer 401 in the JSON envelope.
            // The SPA uses the stateful (cookie/session) guard, where a session
            // store is present; token/desktop clients have none, so only the
            // session-backed path is invalidated (findAuth via guard logout).
            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return ApiResponse::unauthorized('Your account is no longer active.');
        }

        return $next($request);
    }
}
