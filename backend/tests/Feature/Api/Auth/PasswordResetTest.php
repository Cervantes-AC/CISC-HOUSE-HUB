<?php

namespace Tests\Feature\Api\Auth;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

/**
 * Password reset through Laravel's broker (Module 7). The request endpoint
 * must never disclose whether an email is registered; the completion endpoint
 * must reject invalid or expired tokens.
 */
class PasswordResetTest extends TestCase
{
    private function user(): User
    {
        return User::factory()->create([
            'email' => 'student@example.com',
            'password_hash' => 'OldPassword123',
            'role' => UserRole::Faculty,
        ]);
    }

    public function test_unknown_email_gets_the_same_generic_answer(): void
    {
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com'])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'If an account matches that email address, a password reset link has been sent.',
            );
    }

    public function test_known_email_receives_a_reset_link(): void
    {
        Notification::fake();
        $user = $this->user();

        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'student@example.com'])
            ->assertOk()
            ->assertJsonPath(
                'message',
                'If an account matches that email address, a password reset link has been sent.',
            );

        Notification::assertSentTo($user, ResetPassword::class);
    }

    public function test_valid_token_resets_the_password(): void
    {
        $user = $this->user();
        // Facade-level call: `Password::broker()` has no return type in the
        // facade's @method list, so only this form resolves statically.
        $token = Password::createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'student@example.com',
            'token' => $token,
            'password' => 'BrandNew123',
            'password_confirmation' => 'BrandNew123',
        ])->assertOk()->assertJsonPath('message', 'Your password has been reset. You can now sign in.');

        $user->refresh();
        $this->assertTrue(Hash::check('BrandNew123', $user->password_hash));

        $this->withHeaders(['Referer' => 'http://localhost/'])
            ->postJson('/api/v1/auth/login', [
                'email' => 'student@example.com',
                'password' => 'BrandNew123',
            ])->assertOk();
    }

    public function test_invalid_token_is_rejected(): void
    {
        $this->user();

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'student@example.com',
            'token' => 'not-a-real-token',
            'password' => 'BrandNew123',
            'password_confirmation' => 'BrandNew123',
        ])->assertStatus(422)->assertJsonPath(
            'message',
            'This password reset link is invalid or has expired.',
        );
    }
}
