<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps the mobile app to what it is for. Bearer tokens are only issued to the
 * mobile app, so a request that authenticates with one is a mobile request.
 * Cookie-session (web SPA) requests carry no bearer token and are unaffected.
 *
 *  1. Only students and house officers may use mobile. A token belonging to any
 *     other role (issued before this rule, or the role changed since) is deleted.
 *  2. Mobile is read-only. Nothing may be created, updated or deleted, so an
 *     officer on mobile can view and show the QR but cannot change anything,
 *     even though the same officer can on the web. The only writes allowed are
 *     signing out, a student checking in, and marking your own notification read.
 */
class RestrictMobileAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || $request->bearerToken() === null) {
            return $next($request);
        }

        if (! $user->role->allowsMobile()) {
            $token = $user->currentAccessToken();

            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            }

            return ApiResponse::forbidden('Only students and house officers can use the mobile app.');
        }

        if (! $request->isMethodSafe() && ! $this->isAllowedWrite($request, $user->role)) {
            return ApiResponse::forbidden('The mobile app is read-only.');
        }

        return $next($request);
    }

    private function isAllowedWrite(Request $request, UserRole $role): bool
    {
        // Sign out of this device.
        if ($request->isMethod('DELETE') && $request->is('api/v1/auth/token')) {
            return true;
        }

        // Mark one of your own notifications as read (the policy checks ownership).
        if ($request->isMethod('PATCH') && $request->is('api/v1/notifications/*')) {
            return true;
        }

        // A student checks in to an event. Officers only show the code.
        return $role === UserRole::Student
            && $request->isMethod('POST')
            && $request->is('api/v1/attendance/verify');
    }
}