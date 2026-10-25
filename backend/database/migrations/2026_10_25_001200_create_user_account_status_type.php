<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Stage 1a of the account-lifecycle rollout (audit §8.3, risk R-2): create the
 * `user_account_status` native PostgreSQL enum in its OWN migration, isolated
 * from any statement that writes a value of that type into a column. Creation
 * is wrapped in a duplicate_object-guarded DO block so it is safe under a
 * partial re-run (mirrors create_schema_types.php).
 *
 * `pending` and `active`/`deactivated` are required states (D-05);
 * `suspended` and `invited` are defined for forward compatibility but are not
 * wired to any transition this phase.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            DO \$\$ BEGIN
                CREATE TYPE user_account_status AS ENUM
                    ('pending', 'active', 'suspended', 'deactivated', 'invited');
            EXCEPTION WHEN duplicate_object THEN NULL;
            END \$\$;
        ");
    }

    public function down(): void
    {
        DB::statement('DROP TYPE IF EXISTS user_account_status CASCADE');
    }
};
