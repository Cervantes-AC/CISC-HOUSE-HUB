<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ForgotPasswordRequest;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Requests\Api\V1\RegisterRequest;
use App\Http\Requests\Api\V1\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Throwable;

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
     * POST /api/v1/auth/register — self-service sign-up.
     *
     * Always creates a `student` account with is_active = false and never
     * starts a session: an administrator must approve the account before it
     * can sign in (privilege-escalation guard, constraints.md §5).
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $user = DB::transaction(fn () => User::create([
            'email' => $request->email(),
            // The `hashed` cast on User hashes this before persisting.
            'password_hash' => $request->password(),
            'full_name' => $request->fullName(),
            'role' => UserRole::Student,
            'is_active' => false,
        ]));

        return ApiResponse::created(
            ['user' => new UserResource($user)],
            'Registration received. An administrator must activate your account before you can sign in.',
        );
    }

    /**
     * POST /api/v1/auth/forgot-password — send a reset link through the password
     * broker. The response is identical for known and unknown emails so the
     * endpoint cannot be used to enumerate accounts.
     */
    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        try {
            Password::sendResetLink(['email' => $request->email()]);
        } catch (Throwable $e) {
            // Delivery problems are logged server-side; the caller still gets
            // the generic answer so account existence is never revealed.
            report($e);
        }

        return ApiResponse::ok(
            null,
            'If an account matches that email address, a password reset link has been sent.',
        );
    }

    /**
     * POST /api/v1/auth/reset-password — complete the reset with a broker token.
     */
    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::reset(
            [
                'email' => $request->email(),
                'password' => $request->password(),
                'password_confirmation' => $request->password(),
                'token' => $request->token(),
            ],
            function (User $user, string $password): void {
                // `hashed` cast hashes the plain value before saving.
                $user->forceFill([
                    'password_hash' => $password,
                    'failed_logins' => 0,
                ])->save();
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            return ApiResponse::validation(
                'This password reset link is invalid or has expired.',
                ['email' => ['This password reset link is invalid or has expired.']],
            );
        }

        return ApiResponse::ok(null, 'Your password has been reset. You can now sign in.');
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
