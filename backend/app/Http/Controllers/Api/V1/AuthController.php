<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ChangePasswordRequest;
use App\Http\Requests\Api\V1\ForgotPasswordRequest;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Requests\Api\V1\RegisterRequest;
use App\Http\Requests\Api\V1\ResetPasswordRequest;
use App\Http\Requests\Api\V1\UpdateProfileRequest;
use App\Http\Resources\StudentResource;
use App\Http\Resources\UserResource;
use App\Models\Student;
use App\Models\User;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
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
            || ! Auth::guard('web')->validate(['email' => $user->email, 'password' => $request->password()])
            || ! $user->is_active) {
            return ApiResponse::unauthorized('The provided credentials are incorrect.');
        }

        if (! $user->role->allowsWeb()) {
            return ApiResponse::forbidden(
                'Student accounts cannot sign in to the web app. Please use the mobile app.',
            );
        }

        Auth::guard('web')->login($user);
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
                // Whoever held the old password loses every session and token.
                $user->revokeAccess();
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
        // A Bearer request has no session to end: revoke its token instead.
        if (! $request->hasSession()) {
            return $this->revokeToken($request);
        }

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
        return ApiResponse::ok($this->profile($request->user()));
    }

    /** PATCH /api/v1/auth/profile — change the signed-in user's own display name. */
    public function updateProfile(UpdateProfileRequest $request, AuditLogger $audit): JsonResponse
    {
        $user = $request->user();
        $old = $user->full_name;

        $user->forceFill(['full_name' => $request->fullName()])->save();
        $audit->record(
            actor: $user,
            action: 'user.profile_updated',
            entityType: 'user',
            entityId: (int) $user->id,
            old: ['full_name' => $old],
            new: ['full_name' => $user->full_name],
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok($this->profile($user));
    }

    /** POST /api/v1/auth/change-password — needs the current password; signs out other devices. */
    public function changePassword(ChangePasswordRequest $request, AuditLogger $audit): JsonResponse
    {
        $user = $request->user();

        if (! Auth::guard('web')->validate(['email' => $user->email, 'password' => $request->currentPassword()])) {
            throw ValidationException::withMessages(['current_password' => ['The current password is incorrect.']]);
        }

        $user->forceFill(['password_hash' => $request->newPassword(), 'failed_logins' => 0])->save();

        // Other devices must sign in again; this one stays signed in.
        $token = $user->currentAccessToken();
        $user->revokeOtherAccess(
            $token instanceof PersonalAccessToken ? (int) $token->id : null,
            $request->hasSession() ? $request->session()->getId() : null,
        );

        // The new password itself is never written to the log.
        $audit->record(
            actor: $user,
            action: 'user.password_changed',
            entityType: 'user',
            entityId: (int) $user->id,
            new: ['other_devices_signed_out' => true],
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(null, 'Your password has been changed. Other devices were signed out.');
    }

    /**
     * POST /api/v1/auth/token — Bearer-token sign-in for native clients.
     * Same credential rules as login(), but no session is started.
     */
    public function issueToken(LoginRequest $request): JsonResponse
    {
        $user = User::whereRaw('lower(email) = ?', [$request->email()])->first();

        if (! $user
            || ! Auth::guard('web')->validate(['email' => $user->email, 'password' => $request->password()])
            || ! $user->is_active) {
            return ApiResponse::unauthorized('The provided credentials are incorrect.');
        }

        if (! $user->role->allowsMobile()) {
            return ApiResponse::forbidden(
                'Administrator and faculty accounts cannot use the mobile app. Please use the web app.',
            );
        }
        $device = $request->deviceName();

        // One token per device: signing in again replaces the old one.
        $user->tokens()->where('name', $device)->delete();

        // Explicit 'mobile' ability, never '*': a wildcard token would also pass the
        // desktop app's ability check ('desktop-admin') because '*' matches everything.
        $token = $user->createToken($device, ['mobile'], now()->addDays(14));

        $user->forceFill([
            'last_login_at' => now(),
            'failed_logins' => 0,
        ])->save();

        return ApiResponse::created([
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $token->accessToken->expires_at?->toIso8601String(),
            'user' => $this->profile($user),
        ]);
    }

    /**
     * DELETE /api/v1/auth/token — sign out this device only.
     */
    public function revokeToken(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();

        // A cookie (SPA) request carries a TransientToken, which has nothing to delete.
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return ApiResponse::noContent();
    }

    /** The user plus their student profile (and current house) for the app's home screen. */
    private function profile(User $user): array
    {
        $student = Student::query()
            ->with('currentHouseAssignment.house')
            ->where('user_id', $user->id)
            ->first();

        return (new UserResource($user))->resolve() + [
            'student' => $student ? (new StudentResource($student))->resolve() : null,
        ];
    }
}
