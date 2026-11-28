<?php

namespace Tests\Feature\Api\Auth;

use App\Enums\DesktopPermission;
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
                    'permissions',
                ],
            ])
            ->assertJsonPath('data.user.id', $admin->id)
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonPath('data.user.is_active', true)
            ->assertJsonPath(
                'data.permissions',
                DesktopPermission::forRole(UserRole::Admin),
            );

        $this->assertArrayNotHasKey('password_hash', $response->json('data.user'));
        $token = PersonalAccessToken::query()
            ->where('tokenable_id', $admin->id)
            ->where('name', 'desktop-admin')
            ->firstOrFail();
        $this->assertSame(
            ['desktop-admin', ...DesktopPermission::forRole(UserRole::Admin)],
            $token->abilities,
        );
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

    public function test_only_active_admins_receive_desktop_permissions(): void
    {
        $admin = User::factory()->admin()->create();
        $inactiveAdmin = User::factory()->admin()->inactive()->create();
        $student = User::factory()->create();

        $this->assertSame(
            DesktopPermission::forRole(UserRole::Admin),
            $admin->desktopPermissions(),
        );
        $this->assertSame([], $inactiveAdmin->desktopPermissions());
        $this->assertSame([], $student->desktopPermissions());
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

        $revocableToken = $student->createToken('desktop-admin', ['desktop-admin']);
        // Sanctum caches the resolved guard between requests in the test
        // application; resolve the next bearer token afresh.
        $this->app['auth']->forgetGuards();
        $this->withToken($revocableToken->plainTextToken)
            ->getJson('/api/v1/desktop/auth/me')
            ->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->withToken($revocableToken->plainTextToken)
            ->postJson('/api/v1/desktop/auth/logout')
            ->assertNoContent();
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
            ->assertJsonPath(
                'data.permissions',
                DesktopPermission::forRole(UserRole::Admin),
            )
            ->assertJsonMissingPath('data.password_hash');

        $current->accessToken->refresh();
        $this->assertSame(
            ['desktop-admin', ...DesktopPermission::forRole(UserRole::Admin)],
            $current->accessToken->abilities,
        );

        $this->withToken($current->plainTextToken)
            ->postJson('/api/v1/desktop/auth/logout')
            ->assertNoContent();

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $current->accessToken->id]);
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $other->accessToken->id]);

        $this->app['auth']->forgetGuards();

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

    public function test_desktop_student_routes_require_authentication_and_permission(): void
    {
        $this->getJson('/api/v1/students')->assertUnauthorized();

        $admin = User::factory()->admin()->create();
        $readOnlyToken = $admin->createToken(
            'desktop-admin',
            ['desktop-admin', DesktopPermission::StudentsView->value],
        );

        $this->withToken($readOnlyToken->plainTextToken)
            ->getJson('/api/v1/students')
            ->assertOk();

        $this->withToken($readOnlyToken->plainTextToken)
            ->postJson('/api/v1/students', [])
            ->assertForbidden();
    }

    public function test_desktop_module_routes_require_the_matching_permission_ability(): void
    {
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('desktop-admin', ['desktop-admin']);
        $headers = ['Authorization' => 'Bearer '.$token->plainTextToken];

        foreach ([
            ['GET', '/api/v1/users'],
            ['POST', '/api/v1/users'],
            ['GET', '/api/v1/events'],
            ['POST', '/api/v1/events'],
            ['POST', '/api/v1/attendance/verify'],
            ['GET', '/api/v1/point-rules'],
            ['POST', '/api/v1/point-rules'],
            ['GET', '/api/v1/reports/membership'],
            ['GET', '/api/v1/announcements'],
            ['POST', '/api/v1/announcements'],
            ['GET', '/api/v1/audit-logs'],
        ] as [$method, $uri]) {
            $this->json($method, $uri, [], $headers)->assertForbidden();
        }
    }

    public function test_existing_session_authentication_keeps_policy_behavior(): void
    {
        $student = User::factory()->student()->create();
        $this->withHeaders(['Referer' => 'http://localhost/'])
            ->actingAs($student)
            ->getJson('/api/v1/houses')
            ->assertOk();
    }

    public function test_non_desktop_tokens_keep_existing_policy_access_but_not_admin_writes(): void
    {
        $faculty = User::factory()->create();
        $token = $faculty->createToken('mobile-client', ['*']);

        $this->withToken($token->plainTextToken)
            ->getJson('/api/v1/houses')
            ->assertOk();

        $this->withToken($token->plainTextToken)
            ->postJson('/api/v1/houses', [])
            ->assertForbidden();
    }
}
