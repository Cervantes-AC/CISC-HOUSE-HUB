<?php

namespace Tests\Feature\Api\Auth;

use App\Models\Student;
use App\Models\User;
use Tests\TestCase;
use App\Enums\UserRole;
use App\Models\Event;
use Laravel\Sanctum\Sanctum;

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
        private function makeEvent(): Event
    {
        return Event::factory()->ongoingWithGeofence()->create([
            'created_by' => User::factory()->admin()->create()->id,
        ]);
    }

    public function test_admin_cannot_get_a_mobile_token(): void
    {
        $admin = User::factory()->admin()->create(['password_hash' => 'secret-password']);

        $this->postJson('/api/v1/auth/token', [
            'email' => $admin->email, 'password' => 'secret-password', 'device_name' => 'pixel-7',
        ])->assertForbidden();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_faculty_cannot_get_a_mobile_token(): void
    {
        $faculty = User::factory()->faculty()->create(['password_hash' => 'secret-password']);

        $this->postJson('/api/v1/auth/token', [
            'email' => $faculty->email, 'password' => 'secret-password',
        ])->assertForbidden();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_role_is_not_revealed_without_valid_credentials(): void
    {
        $admin = User::factory()->admin()->create(['password_hash' => 'secret-password']);

        $this->postJson('/api/v1/auth/token', [
            'email' => $admin->email, 'password' => 'not-the-password',
        ])->assertUnauthorized();
    }

    public function test_house_officer_can_get_a_mobile_token(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);

        $this->postJson('/api/v1/auth/token', [
            'email' => $officer->email, 'password' => 'secret-password',
        ])->assertCreated()->assertJsonPath('data.user.role', 'house_officer');
    }

    public function test_an_admin_token_issued_before_the_rule_is_refused_and_deleted(): void
    {
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('old-phone')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertForbidden();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_token_stops_working_when_the_role_changes_to_admin(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);
        $token = $this->signIn($officer);

        $this->withToken($token)->getJson('/api/v1/events')->assertOk();

        $officer->forceFill(['role' => UserRole::Admin, 'officer_house_id' => null])->save();
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/v1/events')->assertForbidden();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_admin_web_session_login_is_not_affected(): void
    {
        $admin = User::factory()->admin()->create(['password_hash' => 'secret-password']);

        $this->withHeaders(['Referer' => 'http://localhost/'])->postJson('/api/v1/auth/login', [
            'email' => $admin->email, 'password' => 'secret-password',
        ])->assertOk();
    }

    public function test_officer_gets_the_qr_token_and_six_digit_code_for_their_house_event(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);
        $event = $this->makeEvent();
        $event->houses()->sync([$officer->officer_house_id]);

        $this->withToken($this->signIn($officer))
            ->getJson("/api/v1/events/{$event->id}/qr-token")
            ->assertOk()
            ->assertJsonPath('data.event_id', $event->id)
            ->assertJsonStructure(['data' => ['token', 'short_code', 'expires_at', 'rotation_secs']])
            ->assertJsonMissingPath('data.qr_secret');
    }

    public function test_officer_cannot_get_the_qr_for_another_houses_event(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);
        $event = $this->makeEvent(); // no houses attached

        $this->withToken($this->signIn($officer))
            ->getJson("/api/v1/events/{$event->id}/qr-token")
            ->assertForbidden();
    }

    public function test_student_cannot_get_the_qr_token(): void
    {
        $student = $this->makeUser();
        $event = $this->makeEvent();

        $this->withToken($this->signIn($student))
            ->getJson("/api/v1/events/{$event->id}/qr-token")
            ->assertForbidden();
    }

    public function test_the_same_officer_can_write_on_the_web_but_not_on_mobile(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);

        // Web (no bearer token): reaches validation, so it is authorized.
        Sanctum::actingAs($officer);
        $this->postJson('/api/v1/events', [])->assertUnprocessable();

        // Mobile (bearer token): refused before it gets that far.
        $this->app['auth']->forgetGuards();
        $this->withToken($this->signIn($officer))->postJson('/api/v1/events', [])->assertForbidden();
    }

    public function test_an_officer_on_mobile_cannot_create_update_or_delete_anything(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);
        $event = $this->makeEvent();
        $event->houses()->sync([$officer->officer_house_id]);
        $token = $this->signIn($officer);

        $this->withToken($token)->postJson('/api/v1/events', [])->assertForbidden();
        $this->withToken($token)->patchJson("/api/v1/events/{$event->id}", ['title' => 'x'])->assertForbidden();
        $this->withToken($token)->patchJson("/api/v1/events/{$event->id}/status", ['status' => 'cancelled'])->assertForbidden();
        $this->withToken($token)->deleteJson("/api/v1/events/{$event->id}")->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/events/{$event->id}/attendance", [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/announcements', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/point-awards', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/notifications/mark-all-read')->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/attendance/verify', [])->assertForbidden();

        $this->assertDatabaseHas('events', ['id' => $event->id]);
    }

    public function test_an_officer_on_mobile_can_still_view_and_show_the_qr_and_sign_out(): void
    {
        $officer = User::factory()->houseOfficer()->create(['password_hash' => 'secret-password']);
        $event = $this->makeEvent();
        $event->houses()->sync([$officer->officer_house_id]);
        $token = $this->signIn($officer);

        $this->withToken($token)->getJson('/api/v1/events')->assertOk();
        $this->withToken($token)->getJson("/api/v1/events/{$event->id}/qr-token")->assertOk();
        $this->withToken($token)->deleteJson('/api/v1/auth/token')->assertNoContent();
    }

    public function test_a_student_on_mobile_cannot_change_anything_except_check_in_and_own_notifications(): void
    {
        $student = $this->makeUser();
        $token = $this->signIn($student);

        $this->withToken($token)->postJson('/api/v1/events', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/announcements', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/notifications/mark-all-read')->assertForbidden();

        // Check-in gets through the gate (it then fails validation, not authorization).
        $this->withToken($token)->postJson('/api/v1/attendance/verify', [])->assertUnprocessable();
    }
        public function test_a_mobile_token_has_only_the_mobile_ability_so_it_cannot_pass_the_desktop_check(): void
    {
        $student = $this->makeUser();
        $this->signIn($student);

        $abilities = $student->tokens()->first()->abilities;

        $this->assertSame(['mobile'], $abilities);
        $this->assertFalse($student->tokens()->first()->can('desktop-admin'));
    }

    public function test_a_desktop_token_is_not_subject_to_the_mobile_rules(): void
    {
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('desktop', ['desktop-admin', 'events.manage'])->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
        // Reaches validation instead of being refused as "read-only".
        $this->withToken($token)->postJson('/api/v1/events', [])->assertUnprocessable();
    }
        public function test_a_mobile_token_can_read_everything_the_app_screens_need(): void
    {
        $token = $this->signIn($this->makeUser());

        foreach (['auth/me', 'houses', 'rankings', 'events', 'notifications', 'announcements'] as $path) {
            $this->withToken($token)->getJson("/api/v1/{$path}")->assertOk();
        }
    }
    
}