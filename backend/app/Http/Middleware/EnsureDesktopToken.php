<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureDesktopToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->user()?->currentAccessToken();
        if (
            ! $token instanceof PersonalAccessToken
            || ! $token->can('desktop-admin')
        ) {
            return ApiResponse::forbidden('A desktop administrator token is required.');
        }

        return $next($request);
    }
}
