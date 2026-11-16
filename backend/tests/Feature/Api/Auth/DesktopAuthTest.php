<?php

namespace Tests\Feature\Api\Auth;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class DesktopAuthTest extends TestCase
{
    public function test_admin_can_login_and_receive_a_scoped_token_and_safe_user(): void
    {
        $admin = User::factory()->admin()->create([
            'email' => 'admin@example.com',
            'password_hash' => 'secret-password',
        ]);

        $response = $this->postJson('/api/v1/desktop/auth/login', [
            'email' => $admin->email,
            'password' => 'secret-password',
        ]);

        $response->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'token',
                    'user' => ['id', 'full_name', 'email', 'role', 'is_active'],
                ],
            ])
            ->assertJsonPath('data.user.id', $admin->id)
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonPath('data.user.is_active', true);

        $this->assertArrayNotHasKey('password_hash', $response->json('data.user'));
        $token = PersonalAccessToken::query()
            ->where('tokenable_id', $admin->id)
            ->where('name', 'desktop-admin')
            ->firstOrFail();
        $this->assertSame(['desktop-admin'], $token->abilities);
        $this->assertNotNull($token->expires_at);
    }

    public function test_wrong_password_and_nonexistent_email_are_unauthorized(): void
    {
        User::factory()->admin()->create([
            'email' => 'admin@example.com',
            'password_hash' => 'secret-password',
        ]);

        $this->postJson('/api/v1/desktop/auth/login', [
            'email' => 'admin@example.com',
            'password' => 'incorrect-password',
        ])->assertUnauthorized();

        $this->postJson('/api/v1/desktop/auth/login', [
            'email' => 'missing@example.com',
            'password' => 'secret-password',
        ])->assertUnauthorized();
    }

    public function test_inactive_admin_cannot_issue_a_desktop_token(): void
    {
        $admin = User::factory()->admin()->inactive()->create([
            'email' => 'inactive-admin@example.com',
            'password_hash' => 'secret-password',
        ]);

        $this->postJson('/api/v1/desktop/auth/login', [
            'email' => $admin->email,
            'password' => 'secret-password',
        ])->assertUnauthorized();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_non_admin_roles_are_rejected(): void
    {
        $house = House::factory()->create();
        $users = [
            User::factory()->houseOfficer()->create([
                'email' => 'officer@example.com',
                'password_hash' => 'secret-password',
                'officer_house_id' => $house->id,
            ]),
            User::factory()->faculty()->create([
                'email' => 'faculty@example.com',
                'password_hash' => 'secret-password',
            ]),
            User::factory()->create([
                'email' => 'student@example.com',
                'password_hash' => 'secret-password',
                'role' => UserRole::Student,
            ]),
        ];

        foreach ($users as $user) {
            $this->postJson('/api/v1/desktop/auth/login', [
                'email' => $user->email,
                'password' => 'secret-password',
            ])->assertForbidden();
        }

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_missing_credentials_return_validation_errors(): void
    {
        $this->postJson('/api/v1/desktop/auth/login', [])
            ->assertUnprocessable()
            ->assertJsonStructure(['message', 'errors' => ['email', 'password']]);
    }

    public function test_current_user_requires_a_valid_desktop_token(): void
    {
        $this->getJson('/api/v1/desktop/auth/me')->assertUnauthorized();
        $this->withToken('invalid-token')
            ->getJson('/api/v1/desktop/auth/me')
            ->assertUnauthorized();

        $student = User::factory()->create();
        $studentToken = $student->createToken('other-client', ['*'])->plainTextToken;
        $this->withToken($studentToken)
            ->getJson('/api/v1/desktop/auth/me')
            ->assertForbidden();
    }

    public function test_admin_can_restore_current_user_and_logout_only_current_token(): void
    {
        $admin = User::factory()->admin()->create();
        $current = $admin->createToken('desktop-admin', ['desktop-admin']);
        $other = $admin->createToken('other-device', ['*']);

        $this->withToken($current->plainTextToken)
            ->getJson('/api/v1/desktop/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $admin->id)
            ->assertJsonPath('data.role', 'admin')
            ->assertJsonMissingPath('data.password_hash');

        $this->withToken($current->plainTextToken)
            ->postJson('/api/v1/desktop/auth/logout')
            ->assertNoContent();

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $current->accessToken->id]);
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $other->accessToken->id]);

        $this->withToken($current->plainTextToken)
            ->getJson('/api/v1/desktop/auth/me')
            ->assertUnauthorized();
    }

    public function test_desktop_token_routes_reject_session_authentication(): void
    {
        $admin = User::factory()->admin()->create();
        Auth::login($admin);

        $this->getJson('/api/v1/desktop/auth/me')->assertForbidden();
    }

    public function test_existing_session_login_remains_unchanged(): void
    {
        $admin = User::factory()->admin()->create([
            'email' => 'web-admin@example.com',
            'password_hash' => 'secret-password',
        ]);

        $response = $this->withHeaders(['Referer' => 'http://localhost/'])
            ->postJson('/api/v1/auth/login', [
                'email' => $admin->email,
                'password' => 'secret-password',
            ]);

        $response->assertOk()
            ->assertJsonPath('data.id', $admin->id);
        $this->assertTrue(Auth::check());
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_desktop_login_is_rate_limited(): void
    {
        $admin = User::factory()->admin()->create([
            'email' => 'rate-limited-desktop@example.com',
            'password_hash' => 'secret-password',
        ]);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/desktop/auth/login', [
                'email' => $admin->email,
                'password' => 'incorrect-password',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/v1/desktop/auth/login', [
            'email' => $admin->email,
            'password' => 'incorrect-password',
        ])->assertTooManyRequests();
    }
}
