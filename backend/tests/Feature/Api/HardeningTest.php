<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class HardeningTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin', 'is_active' => true]);
    }

    #[DataProvider('arrayQueries')]
    public function test_an_array_in_a_query_parameter_is_invalid_input(string $path): void
    {
        $this->actingAs($this->admin())->getJson("/api/v1/{$path}")->assertStatus(400);
    }

    public static function arrayQueries(): array
    {
        return [['students?search[]=a'], ['events?status[]=draft'], ['users?per_page[]=1'], ['audit-logs?action[a]=b']];
    }

    public function test_web_logout_with_an_app_token_revokes_that_token(): void
    {
        $admin = $this->admin();
        $token = $admin->createToken('desktop-admin', ['desktop-admin'])->plainTextToken;

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertNoContent();

        $this->assertSame(0, $admin->tokens()->count());
    }

    #[DataProvider('adminRemovals')]
    public function test_removing_an_administrator_locks_the_admin_rows_inside_the_transaction(string $method, string $suffix, array $body): void
    {
        $actor = $this->admin();
        $target = $this->admin();
        $depth = DB::transactionLevel();
        $lockedAt = [];
        DB::listen(function ($query) use (&$lockedAt): void {
            if (str_contains($query->sql, 'for update') && str_contains($query->sql, '"users"')) {
                $lockedAt[] = DB::transactionLevel();
            }
        });

        $this->actingAs($actor)->json($method, "/api/v1/users/{$target->id}{$suffix}", $body)->assertOk();

        $this->assertNotEmpty($lockedAt, 'no row lock was taken');
        $this->assertGreaterThan($depth, $lockedAt[0]);
    }

    public static function adminRemovals(): array
    {
        return [
            'demote' => ['PATCH', '', ['role' => 'faculty']],
            'suspend' => ['POST', '/suspend', ['reason' => 'testing']],
            'reject' => ['POST', '/reject', ['reason' => 'testing']],
        ];
    }

    public function test_desktop_sign_in_discards_that_accounts_expired_tokens(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true, 'password_hash' => 'password123']);
        $admin->createToken('desktop-admin', ['desktop-admin'], now()->subDay());
        $admin->createToken('desktop-admin', ['desktop-admin'], now()->addDay());

        $this->postJson('/api/v1/desktop/auth/login', ['email' => $admin->email, 'password' => 'password123'])->assertOk();

        $this->assertSame(2, $admin->tokens()->count()); // the live one and the new one
    }

    public function test_expired_tokens_are_pruned_on_a_schedule(): void
    {
        Artisan::call('schedule:list');

        $this->assertStringContainsString('sanctum:prune-expired', Artisan::output());
    }
}
