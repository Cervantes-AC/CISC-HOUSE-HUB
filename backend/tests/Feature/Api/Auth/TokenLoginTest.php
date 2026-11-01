<?php

namespace Tests\Feature\Api\Auth;

use App\Models\Student;
use App\Models\User;
use Tests\TestCase;

class TokenLoginTest extends TestCase
{
    private function signIn(User $user, string $device = 'pixel-7'): string
    {
        return $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'secret-password',
            'device_name' => $device,
        ])->assertCreated()->json('data.token');
    }

    private function makeUser(array $attrs = []): User
    {
        return User::factory()->create($attrs + ['password_hash' => 'secret-password']);
    }

    public function test_valid_credentials_return_a_bearer_token(): void
    {
        $user = $this->makeUser();

        $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'secret-password',
        ])
            ->assertCreated()
            ->assertJsonStructure(['data' => ['token', 'token_type', 'expires_at', 'user' => ['id', 'role']]])
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.user.id', $user->id);
    }

    public function test_token_authenticates_protected_routes(): void
    {
        $user = $this->makeUser();
        $token = $this->signIn($user);

        $this->withToken($token)->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id);

        $this->withToken($token)->getJson('/api/v1/events')->assertOk();
    }

    public function test_wrong_password_returns_401_and_no_token(): void
    {
        $user = $this->makeUser();

        $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'not-the-password',
        ])->assertUnauthorized();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_deactivated_account_cannot_get_a_token(): void
    {
        $user = $this->makeUser(['is_active' => false]);

        $this->postJson('/api/v1/auth/token', [
            'email' => $user->email,
            'password' => 'secret-password',
        ])->assertUnauthorized();
    }

    public function test_token_stops_working_when_the_account_is_deactivated(): void
    {
        $user = $this->makeUser();
        $token = $this->signIn($user);

        $user->forceFill(['is_active' => false])->save();
        $this->app['auth']->forgetGuards(); // the guard caches the user between requests

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_signing_in_again_on_the_same_device_replaces_the_token(): void
    {
        $user = $this->makeUser();

        $this->signIn($user, 'pixel-7');
        $this->signIn($user, 'pixel-7');
        $this->assertDatabaseCount('personal_access_tokens', 1);

        $this->signIn($user, 'galaxy-s23');
        $this->assertDatabaseCount('personal_access_tokens', 2);
    }

    public function test_token_expires_after_fourteen_days(): void
    {
        $user = $this->makeUser();
        $token = $this->signIn($user);

        $this->travel(15)->days();
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_deleting_the_token_signs_the_device_out(): void
    {
        $user = $this->makeUser();
        $token = $this->signIn($user);

        $this->withToken($token)->deleteJson('/api/v1/auth/token')->assertNoContent();
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_me_includes_the_student_profile(): void
    {
        $user = $this->makeUser();
        $student = Student::factory()->create(['user_id' => $user->id]);

        $this->withToken($this->signIn($user))->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.student.id', $student->id);
    }
}