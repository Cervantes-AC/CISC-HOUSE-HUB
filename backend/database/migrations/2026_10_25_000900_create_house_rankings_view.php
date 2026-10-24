<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Module 5: accumulated points and ranking (ties share a rank). Rankings
 * derive only from non-voided awards — never stored ad hoc (constraints.md §4,
 * AC-5 in constraints.md §1).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            CREATE VIEW house_rankings AS
            SELECT h.id AS house_id,
                   h.name,
                   COALESCE(SUM(pa.points), 0)::INTEGER AS total_points,
                   RANK() OVER (ORDER BY COALESCE(SUM(pa.points), 0) DESC) AS rank
            FROM houses h
            LEFT JOIN point_awards pa ON pa.house_id = h.id AND pa.voided_at IS NULL
            GROUP BY h.id, h.name
        ');
    }

    public function down(): void
    {
        DB::statement('DROP VIEW IF EXISTS house_rankings');
    }
};
