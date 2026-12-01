<?php

namespace Tests\Feature\Api\Auth;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class LoginTest extends TestCase
{
    /**
     * A browser SPA sends an Origin/Referer matching a stateful domain; Sanctum
     * only attaches the session store (enabling cookie auth) for such requests.
     */
    private function stateful(): static
    {
        return $this->withHeaders(['Referer' => 'http://localhost/']);
    }

    public function test_valid_credentials_return_user_and_start_session(): void
    {
        $user = User::factory()->create([
            'email' => 'student@example.com',
            'password_hash' => 'secret-password',
            'role' => UserRole::Faculty,
        ]);

        $response = $this->stateful()->postJson('/api/v1/auth/login', [
            'email' => 'student@example.com',
            'password' => 'secret-password',
        ]);

        $response->assertOk()
            ->assertJsonStructure(['data' => ['id', 'full_name', 'email', 'role', 'is_active']])
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.role', 'faculty');

        $this->assertTrue(Auth::check(), 'The session guard should be authenticated after login.');
        $this->assertNotContains('password_hash', array_keys($response->json('data')));
    }

    public function test_student_cannot_sign_in_on_web(): void
    {
        $user = User::factory()->create(['password_hash' => 'secret-password', 'role' => UserRole::Student]);

        $this->stateful()->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'secret-password',
        ])->assertForbidden();

        $this->assertFalse(Auth::check());
    }

    public function test_email_is_matched_case_insensitively(): void
    {
        $house = House::factory()->create();

        User::factory()->create([
            'email' => 'Officer@Example.com',
            'password_hash' => 'secret-password',
            'role' => UserRole::HouseOfficer,
            'officer_house_id' => $house->id,
        ]);

        $this->stateful()->postJson('/api/v1/auth/login', [
            'email' => 'officer@example.com',
            'password' => 'secret-password',
        ])->assertOk();
    }

    public function test_wrong_password_returns_401(): void
    {
        User::factory()->create([
            'email' => 'faculty@example.com',
            'password_hash' => 'secret-password',
            'role' => UserRole::Faculty,
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'faculty@example.com',
            'password' => 'wrong-password',
        ])->assertStatus(401)->assertJsonPath('message', 'The provided credentials are incorrect.');
    }

    public function test_unknown_email_returns_401(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'nobody@example.com',
            'password' => 'secret-password',
        ])->assertStatus(401);
    }

    public function test_deactivated_account_returns_401(): void
    {
        User::factory()->inactive()->create([
            'email' => 'gone@example.com',
            'password_hash' => 'secret-password',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'gone@example.com',
            'password' => 'secret-password',
        ])->assertStatus(401);

        $this->assertFalse(Auth::check());
    }

    public function test_invalid_input_returns_400(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'not-an-email',
            'password' => 'short',
        ])->assertStatus(400)->assertJsonStructure(['message', 'errors' => ['email', 'password']]);
    }

    public function test_login_is_rate_limited(): void
    {
        User::factory()->create([
            'email' => 'spam@example.com',
            'password_hash' => 'secret-password',
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'spam@example.com',
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'spam@example.com',
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }
}
