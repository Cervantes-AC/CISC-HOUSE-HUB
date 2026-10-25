<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Session revocation on account deactivation (audit finding A-2, decision D-06):
 * an established session must die the moment its account stops being active.
 * Two mechanisms are proven together — the EnsureAccountIsActive middleware
 * rejecting the request, and the status-change transaction deleting the row.
 */
class SessionRevocationTest extends TestCase
{
    public function test_deactivated_account_session_is_rejected_by_the_middleware(): void
    {
        $user = User::factory()->inactive()->create();

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_active_account_still_passes_the_middleware(): void
    {
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.id', $user->id);
    }

    public function test_deactivating_a_user_through_the_api_deletes_their_session_rows(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create();

        DB::table('sessions')->insert([
            'id' => 'revoked-session-id',
            'user_id' => $target->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'tests',
            'payload' => 'x',
            'last_activity' => time(),
        ]);

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => false])->assertOk();

        $this->assertSame(
            0,
            DB::table('sessions')->where('user_id', $target->id)->count(),
        );
    }

    public function test_rejecting_an_account_deletes_their_session_rows(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['is_active' => false]);

        DB::table('sessions')->insert([
            'id' => 'rejected-session-id',
            'user_id' => $target->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'tests',
            'payload' => 'x',
            'last_activity' => time(),
        ]);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/reject", ['reason' => 'ineligible'])->assertOk();

        $this->assertSame(0, DB::table('sessions')->where('user_id', $target->id)->count());
    }
}
