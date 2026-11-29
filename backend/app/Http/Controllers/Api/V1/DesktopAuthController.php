<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\DesktopLoginRequest;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

class DesktopAuthController extends Controller
{
    private const TOKEN_NAME = 'desktop-admin';

    private const TOKEN_ABILITY = 'desktop-admin';

    public function login(DesktopLoginRequest $request): JsonResponse
    {
        $user = User::whereRaw('lower(email) = ?', [$request->email()])->first();

        if (
            ! $user
            || ! Hash::check($request->password(), $user->password_hash)
            || ! $user->is_active
        ) {
            return ApiResponse::unauthorized('The provided credentials are incorrect.');
        }

        if ($user->role !== UserRole::Admin) {
            return ApiResponse::forbidden('Administrator access is required.');
        }

        $user->forceFill([
            'last_login_at' => now(),
            'failed_logins' => 0,
        ])->save();

        $user->tokens()->where('name', self::TOKEN_NAME)->where('expires_at', '<', now())->delete();

        $token = $user->createToken(
            self::TOKEN_NAME,
            [self::TOKEN_ABILITY, ...$user->desktopPermissions()],
            now()->addDays(30),
        );

        return ApiResponse::ok([
            'token' => $token->plainTextToken,
            'user' => $this->userPayload($user),
            'permissions' => $user->desktopPermissions(),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user->is_active || $user->role !== UserRole::Admin) {
            return ApiResponse::forbidden('Administrator access is required.');
        }

        $token = $user->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->forceFill([
                'abilities' => [
                    self::TOKEN_ABILITY,
                    ...$user->desktopPermissions(),
                ],
            ])->save();
        }

        return ApiResponse::ok([
            ...$this->userPayload($user),
            'permissions' => $user->desktopPermissions(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();
        if (! $token instanceof PersonalAccessToken) {
            return ApiResponse::forbidden('A desktop access token is required.');
        }

        $token->delete();

        return ApiResponse::noContent();
    }

    /**
     * @return array{id: int, full_name: string, email: string, role: string, is_active: bool}
     */
    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'full_name' => $user->full_name,
            'email' => $user->email,
            'role' => $user->role->value,
            'is_active' => $user->is_active,
        ];
    }
}
