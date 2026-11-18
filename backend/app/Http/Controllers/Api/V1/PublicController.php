<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\House;
use App\Models\HouseRanking;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * Landing-page data for guests. Approved public scope is deliberately narrow:
 * house identity and current standings only. Member counts, student records,
 * announcements and events stay behind authentication (privacy decision
 * confirmed with the project owner).
 */
class PublicController extends Controller
{
    /** GET /api/v1/public/houses — public house branding for the landing page. */
    public function houses(): JsonResponse
    {
        $houses = House::query()
            ->orderBy('id')
            ->get()
            ->map(fn (House $house) => [
                'id' => (int) $house->id,
                'name' => $house->name,
                'color_hex' => $house->color_hex,
                'motto' => $house->motto,
                'description' => $house->description,
            ]);

        return ApiResponse::ok($houses->all());
    }

    /** GET /api/v1/public/rankings — the same derived standings members see. */
    public function rankings(): JsonResponse
    {
        $rows = HouseRanking::query()
            ->orderBy('rank')
            ->orderBy('name')
            ->get()
            ->map(fn (HouseRanking $ranking) => [
                'rank' => (int) $ranking->rank,
                'house_id' => (int) $ranking->house_id,
                'name' => $ranking->name,
                'total_points' => (int) $ranking->total_points,
            ]);

        return ApiResponse::ok($rows->all());
    }
}
