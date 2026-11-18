<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\HouseRanking;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * Current house standings (Module 5, backend.md §4.5). Served straight
 * from the house_rankings view, so totals always derive from the
 * non-voided ledger and ties share a rank — reproducible by construction
 * (constraints.md AC-5). Readable by every authenticated role.
 */
class RankingController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = HouseRanking::query()
            ->orderBy('rank')
            ->orderBy('name')
            ->get()
            ->map(fn (HouseRanking $r) => [
                'rank' => (int) $r->rank,
                'house_id' => (int) $r->house_id,
                'name' => $r->name,
                'total_points' => (int) $r->total_points,
            ]);

        return ApiResponse::ok($rows->all());
    }
}
