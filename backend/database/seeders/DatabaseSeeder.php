<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     *
     * Houses are always seeded (reference data). The bootstrap admin is
     * only created for non-production environments to avoid a well-known
     * password in a real deployment.
     */
    public function run(): void
    {
        $this->call(HouseSeeder::class);

        if (! app()->environment('production')) {
            $this->call(AdminSeeder::class);
        }
    }
}
