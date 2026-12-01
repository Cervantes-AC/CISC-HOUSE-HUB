<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\AnalyticsService;
use App\Services\ReportSummaryService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * Administrator analytics and AI report summaries. Administrators only:
 * the figures span every house.
 */
class AnalyticsController extends Controller
{
    public function __construct(
        private readonly AnalyticsService $analytics,
        private readonly ReportSummaryService $summaries,
    ) {}

    /** GET /api/v1/analytics?days=30 — house comparison, weekly trend, top events, rejections. */
    public function overview(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only administrators can view analytics.');
        [$from, $to] = $this->window($request);

        return ApiResponse::ok(['generated_at' => now()->toIso8601String(), ...$this->analytics->overview($from, $to)]);
    }

    /** POST /api/v1/reports/summary — an AI-written summary of one report, with a rule-based fallback. */
    public function summary(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only administrators can generate report summaries.');
        $request->validate(['kind' => ['required', Rule::in(['attendance', 'membership', 'analytics'])]]);
        [$from, $to] = $this->window($request);

        return ApiResponse::ok($this->summaries->generate($request->user(), (string) $request->input('kind'), $from, $to));
    }

    /** @return array{0: Carbon, 1: Carbon} The last `days` days (7 to 365, default 30). */
    private function window(Request $request): array
    {
        $request->validate(['days' => ['nullable', 'integer', 'min:7', 'max:365']]);
        $days = (int) ($request->input('days') ?? $request->query('days', 30));

        return [now()->subDays($days)->startOfDay(), now()];
    }
}
