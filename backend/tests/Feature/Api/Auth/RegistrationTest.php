<?php

namespace Tests\Feature\Api\Auth;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * Self-service registration (Module 7). Sign-up must never grant a privilege
 * or an active account: the role is always `student`, is_active is always
 * false, and an administrator approves the account afterwards.
 */
class RegistrationTest extends TestCase
{
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'full_name' => 'Maria Santos',
            'email' => 'maria@example.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ], $overrides);
    }

    public function test_guest_can_register_a_pending_student_account(): void
    {
        $this->postJson('/api/v1/auth/register', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.user.email', 'maria@example.com')
            ->assertJsonPath('data.user.role', 'student')
            ->assertJsonPath('data.user.is_active', false)
            ->assertJsonStructure(['data' => ['user' => ['id', 'full_name', 'email', 'role', 'is_active']], 'message']);

        $user = User::where('email', 'maria@example.com')->firstOrFail();

        $this->assertSame(UserRole::Student, $user->role);
        $this->assertFalse($user->is_active);
        $this->assertTrue(Hash::check('Secret123', $user->password_hash));
        $this->assertFalse(Auth::check(), 'Registration must not start a session.');
    }

    public function test_registration_ignores_client_supplied_privileges(): void
    {
        $this->postJson('/api/v1/auth/register', $this->payload([
            'role' => 'admin',
            'is_active' => true,
        ]))->assertCreated();

        $user = User::where('email', 'maria@example.com')->firstOrFail();

        $this->assertSame(UserRole::Student, $user->role);
        $this->assertFalse($user->is_active);
    }

    public function test_duplicate_email_is_rejected_case_insensitively(): void
    {
        User::factory()->create(['email' => 'Maria@Example.com']);

        $this->postJson('/api/v1/auth/register', $this->payload())
            ->assertStatus(409)
            ->assertJsonPath('errors.email.0', 'An account with this email address already exists.');
    }

    public function test_weak_or_unconfirmed_password_is_rejected(): void
    {
        $this->postJson('/api/v1/auth/register', $this->payload([
            'password' => 'password',
            'password_confirmation' => 'password',
        ]))->assertStatus(400)->assertJsonStructure(['errors' => ['password']]);

        $this->postJson('/api/v1/auth/register', $this->payload([
            'password_confirmation' => 'Different123',
        ]))->assertStatus(400)->assertJsonStructure(['errors' => ['password']]);
    }

    public function test_pending_account_cannot_sign_in(): void
    {
        $this->postJson('/api/v1/auth/register', $this->payload())->assertCreated();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'maria@example.com',
            'password' => 'Secret123',
        ])->assertStatus(401);
    }

    public function test_admin_can_activate_a_pending_account(): void
    {
        $this->postJson('/api/v1/auth/register', $this->payload())->assertCreated();

        $user = User::where('email', 'maria@example.com')->firstOrFail();
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->patchJson("/api/v1/users/{$user->id}", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        // Login needs a stateful (same-site) request so Sanctum attaches the
        // session store, exactly like the browser SPA does.
        $this->withHeaders(['Referer' => 'http://localhost/'])
            ->postJson('/api/v1/auth/login', [
                'email' => 'maria@example.com',
                'password' => 'Secret123',
            ])->assertForbidden(); // activated, but students use mobile, not web
    }
}
