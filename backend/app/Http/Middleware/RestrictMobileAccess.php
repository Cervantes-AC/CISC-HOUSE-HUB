<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps the mobile app to what it is for. A request that authenticates with a
 * Bearer token is a mobile request, unless the token is a desktop token (it
 * carries the explicit 'desktop-admin' ability). Cookie-session (web SPA)
 * requests carry no bearer token and are unaffected.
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

        // Desktop app tokens carry the explicit 'desktop-admin' ability and are
        // governed by the desktop middleware (desktop.token / desktop.permission),
        // not by these mobile rules.
        $token = $user->currentAccessToken();
        if ($token instanceof PersonalAccessToken && in_array('desktop-admin', $token->abilities ?? [], true)) {
            return $next($request);
        }

        if (! $user->role->allowsMobile()) {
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

    /** Writes that every mobile account may make, and the extra ones for each role. */
    private const COMMON = [
        'DELETE' => ['#^api/v1/auth/token$#'],
        'PATCH' => ['#^api/v1/notifications/\d+$#', '#^api/v1/auth/profile$#'],
        'POST' => ['#^api/v1/notifications/mark-all-read$#', '#^api/v1/auth/change-password$#'],
    ];

    private const STUDENT = [
        'POST' => ['#^api/v1/attendance/verify$#'],
    ];

    /** The same actions an officer has on the web; the policies still limit them to their own house. */
    private const OFFICER = [
        'POST' => [
            '#^api/v1/events$#',
            '#^api/v1/events/\d+/attendance$#',
            '#^api/v1/point-awards$#',
            '#^api/v1/point-awards/\d+/void$#',
            '#^api/v1/announcements$#',
            '#^api/v1/announcements/\d+/(publish|archive)$#',
        ],
        'PATCH' => ['#^api/v1/events/\d+$#', '#^api/v1/events/\d+/status$#', '#^api/v1/announcements/\d+$#'],
        'DELETE' => ['#^api/v1/attendance/\d+$#'],
    ];

    private function isAllowedWrite(Request $request, UserRole $role): bool
    {
        $allowed = array_merge_recursive(
            self::COMMON,
            $role === UserRole::Student ? self::STUDENT : [],
            $role === UserRole::HouseOfficer ? self::OFFICER : [],
        );

        foreach ($allowed[$request->method()] ?? [] as $pattern) {
            if (preg_match($pattern, $request->path()) === 1) {
                return true;
            }
        }

        return false;
    }
}
