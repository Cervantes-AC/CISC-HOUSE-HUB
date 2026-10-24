<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Session/cookie authentication for the React SPA (Sanctum stateful flow).
 * On success the session cookie authenticates subsequent stateful requests;
 * desktop/mobile token flow is a later, separate concern.
 */
class AuthController extends Controller
{
    /**
     * POST /api/v1/login — authenticate and start a session.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::whereRaw('lower(email) = ?', [$request->email()])->first();

        // Uniform 401 for unknown account / wrong password / deactivated,
        // so the response never reveals whether an email is registered.
        if (! $user
            || ! Auth::validate(['email' => $user->email, 'password' => $request->password()])
            || ! $user->is_active) {
            return ApiResponse::unauthorized('The provided credentials are incorrect.');
        }

        Auth::login($user);
        $request->session()->regenerate();

        $user->forceFill([
            'last_login_at' => now(),
            'failed_logins' => 0,
        ])->save();

        return ApiResponse::ok(new UserResource($user));
    }

    /**
     * POST /api/v1/logout — invalidate the current session.
     */
    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return ApiResponse::noContent();
    }

    /**
     * GET /api/v1/me — the authenticated user for the current session.
     */
    public function me(Request $request): JsonResponse
    {
        return ApiResponse::ok(new UserResource($request->user()));
    }
}
