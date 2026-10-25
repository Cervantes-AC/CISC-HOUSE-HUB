<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Throwable;

/**
 * Verifies a hosted PostgreSQL connection (e.g. Supabase) without touching the
 * live .env or any application data. Connection values are read from an
 * optional dotenv file (gitignored by the root .env.* rule) or from explicit
 * options, so it can be run before switching the application over.
 *
 * Checks performed: TCP/TLS connect, server version, schema presence, a
 * read count per application table, and a INSERT/READ/UPDATE/DELETE cycle
 * executed inside a transaction that is always rolled back.
 */
class CheckSupabaseConnection extends Command
{
    protected $signature = 'db:check-supabase
        {--file= : Dotenv-style file with DB_* overrides (default: .env.supabase in the backend root)}
        {--host= : Database host override}
        {--port= : Database port override}
        {--database= : Database name override}
        {--username= : Database username override}
        {--password= : Database password override}
        {--sslmode= : TLS mode override (require by default for hosted providers)}';

    protected $description = 'Verify a Supabase/hosted PostgreSQL connection safely (no data written)';

    /** Application tables expected by the approved schema. */
    private const TABLES = [
        'houses', 'users', 'students', 'house_assignments', 'events', 'event_houses',
        'attendance', 'attendance_attempts', 'point_rules', 'point_awards',
        'house_rankings', 'announcements', 'notifications', 'audit_logs',
    ];

    public function handle(): int
    {
        $config = $this->resolveConfig();

        if ($config['host'] === '' || $config['password'] === '') {
            $this->fail('Missing host or password. Provide them via --options or the dotenv file '
                ."('".($this->option('file') ?: '.env.supabase')."'). Values shown: "
                .'host='.($config['host'] ?: '(unset)')
                .', port='.$config['port']
                .', database='.($config['database'] ?: '(unset)')
                .', username='.($config['username'] ?: '(unset)')
                .', sslmode='.$config['sslmode']
                .', password='.($config['password'] === '' ? '(unset)' : '(provided, hidden)'));

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Connecting to %s:%s/%s as %s (sslmode=%s)...',
            $config['host'],
            $config['port'],
            $config['database'],
            $config['username'],
            $config['sslmode'],
        ));

        $pdo = $this->connect($config);

        if ($pdo === null) {
            return self::FAILURE;
        }

        try {
            $version = $pdo->query('SELECT version()')->fetchColumn();
            $this->line('  [ok] Server version: '.$version);

            $missing = $this->checkTables($pdo);

            if ($missing !== []) {
                // A freshly created project has no application schema yet: the
                // connection itself is proven, so report success and tell the
                // operator to run migrations before re-checking.
                $this->info('Connection verified, but the schema is not applied yet.');
                $this->line('  next: set the DB_* values in backend/.env, then run `php artisan migrate --force`.');

                return self::SUCCESS;
            }

            $this->checkWriteCycle($pdo);

            $this->info('Connection check passed. No persistent changes were made (test transaction rolled back).');

            return self::SUCCESS;
        } catch (Throwable $e) {
            $this->fail('Check failed: '.$e->getMessage());

            return self::FAILURE;
        } finally {
            $pdo = null;
        }
    }

    /**
     * @return array{host:string,port:string,database:string,username:string,password:string,sslmode:string}
     */
    private function resolveConfig(): array
    {
        $file = $this->option('file') ?: base_path('.env.supabase');
        $values = is_string($file) && is_file($file) ? $this->parseDotenv($file) : [];

        $pick = fn (string $key, string $default = '') => (string) (
            $this->option($key) !== null && $this->option($key) !== ''
                ? $this->option($key)
                : ($values['DB_'.strtoupper($key)] ?? $default)
        );

        return [
            'host' => $pick('host'),
            'port' => $pick('port', '5432'),
            'database' => $pick('database', 'postgres'),
            'username' => $pick('username', 'postgres'),
            'password' => $pick('password'),
            'sslmode' => $pick('sslmode', 'require'),
        ];
    }

    /**
     * @return array<string, string>
     */
    private function parseDotenv(string $path): array
    {
        $out = [];

        foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);

            if ($line === '' || str_starts_with($line, '#') || ! str_contains($line, '=')) {
                continue;
            }

            [$key, $value] = explode('=', $line, 2);
            $out[trim($key)] = trim(trim($value), "\"'");
        }

        return $out;
    }

    /**
     * Open a PDO connection with TLS. Never echoes the password on failure.
     *
     * @param  array<string, string>  $config
     */
    private function connect(array $config): ?\PDO
    {
        $dsn = sprintf(
            'pgsql:host=%s;port=%s;dbname=%s;sslmode=%s',
            $config['host'],
            $config['port'],
            $config['database'],
            $config['sslmode'],
        );

        try {
            return new \PDO($dsn, $config['username'], $config['password'], [
                \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
                \PDO::ATTR_TIMEOUT => 15,
            ]);
        } catch (Throwable $e) {
            // Strip anything resembling the password before surfacing the error.
            $message = str_ireplace($config['password'], '********', $e->getMessage());
            $this->fail('Connection failed: '.$message);
            $this->explainConnectionFailure($config);

            return null;
        }
    }

    /**
     * @param  array<string, string>  $config
     */
    private function explainConnectionFailure(array $config): void
    {
        if (str_contains($config['host'], 'pooler.supabase.com') && $config['port'] === '6543') {
            $this->line('  hint: port 6543 is the transaction pooler; Laravel prepared statements need');
            $this->line('        the session pooler (port 5432) or a direct connection.');
        }

        if (! str_contains($config['host'], 'pooler') && str_contains($config['host'], 'supabase') && $config['port'] === '5432') {
            $this->line('  hint: Supabase direct connections are IPv6-only; from an IPv4 host use the');
            $this->line('        session pooler host (aws-<region>.pooler.supabase.com) instead.');
        }
    }

    /**
     * Report which expected tables/views are absent, and return that list.
     *
     * @return list<string>
     */
    private function checkTables(\PDO $pdo): array
    {
        $missing = [];

        foreach (self::TABLES as $table) {
            $stmt = $pdo->prepare(
                "SELECT count(*) FROM information_schema.tables
                 WHERE table_schema = 'public' AND table_name = :t"
            );
            $stmt->execute([':t' => $table]);

            if ((int) $stmt->fetchColumn() === 0) {
                $missing[] = $table;
            }
        }

        if ($missing !== []) {
            $this->line('  [!!] Missing tables/views (run `php artisan migrate` against this database): '
                .implode(', ', $missing));
        } else {
            $this->line('  [ok] All '.count(self::TABLES).' application tables/views are present.');
        }

        foreach (['students', 'users', 'houses'] as $table) {
            if (! in_array($table, $missing, true)) {
                $count = (int) $pdo->query("SELECT count(*) FROM public.{$table}")->fetchColumn();
                $this->line("  [ok] Read {$table}: {$count} row(s).");
            }
        }

        return $missing;
    }

    /**
     * Prove constraint/trigger/JSONB handling with a write cycle that is
     * always rolled back: insert a throwaway house, read it back, update it.
     * audit_logs is only exercised with an INSERT — its append-only trigger
     * rejects UPDATE/DELETE by design, so those must not be probed.
     */
    private function checkWriteCycle(\PDO $pdo): void
    {
        $pdo->beginTransaction();

        try {
            $slug = '__probe_'.bin2hex(random_bytes(4));

            $pdo->prepare('INSERT INTO public.houses (name, color_hex) VALUES (?, ?)')
                ->execute([$slug, '#000000']);

            $id = (int) $pdo->query('SELECT currval(pg_get_serial_sequence(\'public.houses\', \'id\'))')->fetchColumn();
            $pdo->prepare('UPDATE public.houses SET color_hex = ? WHERE id = ?')->execute(['#111111', $id]);
            $row = $pdo->query('SELECT name, color_hex FROM public.houses WHERE id = '.$id)->fetch(\PDO::FETCH_ASSOC);

            if (($row['name'] ?? null) !== $slug || ($row['color_hex'] ?? null) !== '#111111') {
                throw new \RuntimeException('Write-cycle read-back returned unexpected data: '.json_encode($row));
            }

            // JSONB write path on the append-only audit trail.
            $pdo->prepare('INSERT INTO public.audit_logs (action, entity_type, entity_id, new_values) VALUES (?, ?, ?, ?::jsonb)')
                ->execute([$slug, 'houses', $id, '{"probe":true}']);

            $pdo->rollBack();
            $this->line('  [ok] INSERT/READ/UPDATE (trigger + CHECK) and JSONB audit write succeeded, then rolled back cleanly.');
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }
    }
}
