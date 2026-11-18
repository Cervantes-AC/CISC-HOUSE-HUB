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
            || ! in_array('desktop-admin', $token->abilities ?? [], true)
        ) {
            return ApiResponse::forbidden('A desktop access token is required.');
        }

        return $next($request);
    }
}
