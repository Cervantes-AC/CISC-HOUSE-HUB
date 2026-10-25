<?php

namespace Tests\Feature\Console;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * The Supabase/hosted-connection preflight command must fail loudly but
 * safely when credentials are absent, never leak a password, and prove
 * read/write capability without persisting anything.
 */
class CheckSupabaseConnectionTest extends TestCase
{
    /**
     * @return array<string, string>
     */
    private function localConnection(): array
    {
        $config = config('database.connections.pgsql');

        return [
            'host' => (string) $config['host'],
            'port' => (string) $config['port'],
            'database' => (string) $config['database'],
            'username' => (string) $config['username'],
            'password' => (string) $config['password'],
        ];
    }

    public function test_it_fails_gracefully_when_no_credentials_are_supplied(): void
    {
        // Ensure no ambient dotenv file can satisfy the check for this run.
        $missing = storage_path('app/check-supabase-missing.env');

        $this->artisan('db:check-supabase', ['--file' => $missing])
            ->expectsOutputToContain('Missing host or password')
            ->assertExitCode(1);
    }

    public function test_it_never_prints_the_password_when_a_connection_fails(): void
    {
        $secret = 'supabase-secret-never-printed';

        $exitCode = Artisan::call('db:check-supabase', [
            '--host' => '127.0.0.1',
            '--port' => '59999',
            '--database' => 'probe',
            '--username' => 'probe',
            '--password' => $secret,
            '--sslmode' => 'disable',
        ]);

        $output = Artisan::output();

        $this->assertSame(1, $exitCode);
        $this->assertStringNotContainsString($secret, $output, 'Connection errors must not echo credentials.');
    }

    public function test_it_verifies_read_and_write_cycles_without_persisting_data(): void
    {
        $db = $this->localConnection();
        $housesBefore = DB::table('houses')->count();
        $auditBefore = DB::table('audit_logs')->count();

        $this->artisan('db:check-supabase', [
            '--host' => $db['host'],
            '--port' => $db['port'],
            '--database' => $db['database'],
            '--username' => $db['username'],
            '--password' => $db['password'],
            '--sslmode' => 'disable',
        ])
            ->expectsOutputToContain('Connection check passed')
            ->assertExitCode(0);

        $this->assertSame($housesBefore, DB::table('houses')->count(), 'The probe must not leave house rows behind.');
        $this->assertSame($auditBefore, DB::table('audit_logs')->count(), 'The probe must not leave audit rows behind.');
        $this->assertSame(
            0,
            DB::table('houses')->where('name', 'like', '__probe_%')->count(),
            'No probe house may survive the rolled-back transaction.',
        );
    }
}
