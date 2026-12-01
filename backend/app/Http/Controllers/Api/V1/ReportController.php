<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AttendanceReportRequest;
use App\Http\Requests\Api\V1\MembershipReportRequest;
use App\Http\Resources\StudentResource;
use App\Services\ReportService;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;

/**
 * Reports and analytics (Module 8, backend.md §4.6/§6.2). Reads only —
 * every number derives from source records at query time. Authorization:
 * the viewReports Gate admits admin/officer/faculty (students use the
 * regular resource endpoints for their own information); house officers
 * are force-scoped to their own house here, after the Form Request has
 * already rejected explicit foreign-house filters with 403.
 */
class ReportController extends Controller
{
    public function __construct(private readonly ReportService $reports) {}

    public function membership(MembershipReportRequest $request): JsonResponse
    {
        $actor = $request->user();
        $houseId = $actor->isHouseOfficer() && ! $actor->isAdmin()
            ? ($actor->officer_house_id !== null ? (int) $actor->officer_house_id : -1)
            : $request->houseId();

        $result = $this->reports->membership(
            $houseId,
            $request->query('course'),
            $request->filled('year_level') ? (int) $request->query('year_level') : null,
            ListQuery::perPage($request),
        );

        $roster = $result['roster'];
        $response = ApiResponse::paginated(
            $roster->setCollection($roster->getCollection()->map(fn ($s) => new StudentResource($s)))
        );

        // Aggregates travel beside the paginated roster in the same meta.
        $payload = $response->getData(true);
        $payload['meta']['generated_at'] = now()->toIso8601String();
        $payload['meta']['houses'] = $result['houses'];
        $payload['meta']['by_course_year'] = $result['by_course_year'];

        return response()->json($payload, JsonResponse::HTTP_OK);
    }

    public function attendance(AttendanceReportRequest $request): JsonResponse
    {
        $actor = $request->user();
        $houseId = $actor->isHouseOfficer() && ! $actor->isAdmin()
            ? ($actor->officer_house_id !== null ? (int) $actor->officer_house_id : -1)
            : $request->houseId();

        $report = $this->reports->attendance(
            $from = $request->rangeStart(),
            $to = $request->rangeEnd(),
            $houseId,
            $request->eventId(),
            $request->filled('method') ? (string) $request->query('method') : null,
        );

        return ApiResponse::ok([
            'generated_at' => now()->toIso8601String(),
            'range' => [
                'from' => $from->toIso8601String(),
                'to' => $to->toIso8601String(),
            ],
            'filters' => [
                'house_id' => $houseId,
                'event_id' => $request->eventId(),
                'method' => $request->filled('method') ? (string) $request->query('method') : null,
            ],
            ...$report,
        ]);
    }
}
