<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Creates one bootstrap administrator so a fresh install is usable.
 *
 * Development-only convenience: the default password is a well-known value
 * and MUST be rotated before any shared/production use (security-checklist
 * §5). Credentials may be overridden via ADMIN_EMAIL / ADMIN_PASSWORD env.
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = (string) env('ADMIN_EMAIL', 'admin@cischouse.test');

        if (User::whereRaw('lower(email) = ?', [strtolower($email)])->exists()) {
            return;
        }

        User::create([
            'email' => $email,
            'password_hash' => Hash::make((string) env('ADMIN_PASSWORD', 'password')),
            'full_name' => 'System Administrator',
            'role' => UserRole::Admin,
            'is_active' => true,
        ]);
    }
}
