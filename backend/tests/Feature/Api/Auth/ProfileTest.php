<?php

namespace Tests\Feature\Api\Auth;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** A signed-in person can change their own name and password, on any client. */
class ProfileTest extends TestCase
{
    private const OLD = 'secret-password';

    private function signIn(User $user, string $device): string
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/api/v1/auth/token', [
            'email' => $user->email, 'password' => self::OLD, 'device_name' => $device,
        ])->assertCreated()->json('data.token');
    }

    public function test_a_person_changes_their_own_name_and_it_is_audited(): void
    {
        $user = User::factory()->create(['full_name' => 'Old Name']);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/auth/profile', ['full_name' => '  New Name '])
            ->assertOk()
            ->assertJsonPath('data.full_name', 'New Name');

        $this->assertSame('New Name', $user->fresh()->full_name);
        $this->assertTrue(AuditLog::where('action', 'user.profile_updated')->where('entity_id', $user->id)->exists());
    }

    public function test_the_name_cannot_be_empty_or_a_list_and_the_email_cannot_be_changed_here(): void
    {
        $user = User::factory()->create(['email' => 'same@example.com']);
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/auth/profile', ['full_name' => ''])->assertStatus(400);
        $this->patchJson('/api/v1/auth/profile', ['full_name' => ['a']])->assertStatus(400);
        $this->patchJson('/api/v1/auth/profile', ['full_name' => 'Fine Name', 'email' => 'other@example.com'])->assertOk();

        $this->assertSame('same@example.com', $user->fresh()->email);
    }

    public function test_the_profile_needs_a_signed_in_user(): void
    {
        $this->patchJson('/api/v1/auth/profile', ['full_name' => 'x'])->assertUnauthorized();
        $this->postJson('/api/v1/auth/change-password', [])->assertUnauthorized();
    }

    public function test_a_password_change_needs_the_current_password(): void
    {
        $user = User::factory()->create(['password_hash' => self::OLD]);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/auth/change-password', [
            'current_password' => 'wrong-password', 'password' => 'Brand-new-1', 'password_confirmation' => 'Brand-new-1',
        ])->assertStatus(422)->assertJsonValidationErrors('current_password');

        $this->assertTrue(password_verify(self::OLD, $user->fresh()->password_hash));
    }

    public function test_a_weak_or_unconfirmed_new_password_is_refused(): void
    {
        $user = User::factory()->create(['password_hash' => self::OLD]);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/auth/change-password', [
            'current_password' => self::OLD, 'password' => 'short', 'password_confirmation' => 'short',
        ])->assertStatus(400)->assertJsonValidationErrors('password');
        $this->postJson('/api/v1/auth/change-password', [
            'current_password' => self::OLD, 'password' => 'Brand-new-1', 'password_confirmation' => 'Different-1',
        ])->assertStatus(400)->assertJsonValidationErrors('password');
        $this->postJson('/api/v1/auth/change-password', [
            'current_password' => self::OLD, 'password' => self::OLD, 'password_confirmation' => self::OLD,
        ])->assertStatus(400)->assertJsonValidationErrors('password');
    }

    public function test_changing_the_password_keeps_this_device_and_signs_out_the_others(): void
    {
        $user = User::factory()->create(['password_hash' => self::OLD]);
        $here = $this->signIn($user, 'this-phone');
        $other = $this->signIn($user, 'old-tablet');

        $this->withToken($here)->postJson('/api/v1/auth/change-password', [
            'current_password' => self::OLD, 'password' => 'Brand-new-1', 'password_confirmation' => 'Brand-new-1',
        ])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($here)->getJson('/api/v1/auth/me')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($other)->getJson('/api/v1/auth/me')->assertUnauthorized();

        $this->assertTrue(password_verify('Brand-new-1', $user->fresh()->password_hash));
        $audit = AuditLog::where('action', 'user.password_changed')->where('entity_id', $user->id)->firstOrFail();
        $this->assertStringNotContainsString('Brand-new-1', json_encode($audit->new_values));
    }

    public function test_changing_the_password_ends_other_web_sessions(): void
    {
        $user = User::factory()->create(['password_hash' => self::OLD]);
        DB::table('sessions')->insert([
            'id' => 'other-browser', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time(),
        ]);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/auth/change-password', [
            'current_password' => self::OLD, 'password' => 'Brand-new-1', 'password_confirmation' => 'Brand-new-1',
        ])->assertOk();

        $this->assertDatabaseMissing('sessions', ['id' => 'other-browser']);
    }

    public function test_password_changes_are_rate_limited(): void
    {
        $user = User::factory()->create(['password_hash' => self::OLD]);
        Sanctum::actingAs($user);

        $codes = [];
        for ($i = 0; $i < 7; $i++) {
            $codes[] = $this->postJson('/api/v1/auth/change-password', [
                'current_password' => 'wrong-password', 'password' => 'Brand-new-1', 'password_confirmation' => 'Brand-new-1',
            ])->status();
        }

        $this->assertSame(429, end($codes));
    }

    public function test_the_profile_works_for_mobile_and_desktop_tokens_too(): void
    {
        $student = User::factory()->create(['password_hash' => self::OLD]);
        $this->withToken($this->signIn($student, 'phone'))
            ->patchJson('/api/v1/auth/profile', ['full_name' => 'Phone Name'])->assertOk();

        $admin = User::factory()->admin()->create();
        $desktop = $admin->createToken('desktop', ['desktop-admin'])->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withToken($desktop)->patchJson('/api/v1/auth/profile', ['full_name' => 'Desk Name'])->assertOk();
    }
}
