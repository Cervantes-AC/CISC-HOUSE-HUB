<?php

namespace Database\Seeders;

use App\Models\House;
use Illuminate\Database\Seeder;

/**
 * The three official houses with their brand colors (logo-branding.md).
 * Idempotent: keyed on name, safe to re-run (coding-standards.md §5).
 */
class HouseSeeder extends Seeder
{
    public function run(): void
    {
        $houses = [
            ['name' => 'Java', 'color_hex' => '#4C2A72', 'motto' => 'Regal and energetic.'],
            ['name' => 'Python', 'color_hex' => '#2E2A17', 'motto' => 'Grounded and precise.'],
            ['name' => 'Perl', 'color_hex' => '#6B1220', 'motto' => 'Bold and ceremonial.'],
        ];

        foreach ($houses as $house) {
            House::updateOrCreate(
                ['name' => $house['name']],
                ['color_hex' => $house['color_hex'], 'motto' => $house['motto']]
            );
        }
    }
}
