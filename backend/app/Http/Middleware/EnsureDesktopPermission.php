<?php

namespace App\Http\Middleware;

use App\Enums\DesktopPermission;
use App\Enums\UserRole;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureDesktopPermission
{
    public function handle(
        Request $request,
        Closure $next,
        string $permission,
    ): Response {
        $token = $request->user()?->currentAccessToken();

        // Existing web/mobile requests keep their established policy behavior.
        // Only the dedicated desktop token receives desktop capability checks.
        if (! $token instanceof PersonalAccessToken || ! $token->can('desktop-admin')) {
            return $next($request);
        }

        $user = $request->user();
        if (
            ! $user->is_active
            || $user->role !== UserRole::Admin
            || ! DesktopPermission::contains($permission)
            || ! $token->can($permission)
        ) {
            return ApiResponse::forbidden('You do not have permission to perform this action.');
        }

        return $next($request);
    }
}
