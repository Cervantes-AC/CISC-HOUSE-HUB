<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StorePointAwardRequest;
use App\Http\Requests\Api\V1\VoidPointAwardRequest;
use App\Http\Resources\PointAwardResource;
use App\Models\House;
use App\Models\HouseRanking;
use App\Models\PointAward;
use App\Services\PointService;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Point ledger (Module 5). Reads are open to all authenticated roles with
 * house/event/date filters and a voided flag; writes go through PointService
 * so each award and void commits atomically with its audit entry. There is
 * deliberately no edit or delete route — corrections are voids
 * (constraints.md §4.6) and rankings stay reproducible (AC-5).
 */
class PointAwardController extends Controller
{
    public function __construct(private readonly PointService $service) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', PointAward::class);

        $query = PointAward::query()->with(['house', 'event', 'rule']);

        if ($houseId = $request->query('house_id')) {
            $query->where('house_id', (int) $houseId);
        }
        if ($eventId = $request->query('event_id')) {
            $query->where('event_id', (int) $eventId);
        }
        if ($ruleId = $request->query('rule_id')) {
            $query->where('rule_id', (int) $ruleId);
        }
        if ($request->query('voided') !== null) {
            $voided = filter_var($request->query('voided'), FILTER_VALIDATE_BOOLEAN);
            $query->{$voided ? 'whereNotNull' : 'whereNull'}('voided_at');
        }
        if ($from = $request->query('from')) {
            $query->where('awarded_at', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $query->where('awarded_at', '<=', $to);
        }

        $perPage = ListQuery::perPage($request);

        $query->orderByDesc('awarded_at')->orderByDesc('id');
        ListQuery::sort($query, $request, ['awarded_at', 'points']);
        $rows = $query->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $rows->setCollection($rows->getCollection()->map(fn (PointAward $a) => new PointAwardResource($a)))
        );
    }

    public function store(StorePointAwardRequest $request): JsonResponse
    {
        $award = $this->service->award(
            actor: $request->actor(),
            houseId: $request->houseId(),
            points: $request->pointsValue(),
            remarks: $request->remarksText(),
            event: $request->event(),
            rule: $request->rule(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::created(new PointAwardResource($award->load(['house', 'event', 'rule'])));
    }

    /** Reversal: void a ledger row with complete void data (never edit/delete). */
    public function void(VoidPointAwardRequest $request, PointAward $pointAward): JsonResponse
    {
        $award = $this->service->void(
            award: $pointAward,
            actor: $request->actor(),
            reason: $request->reason(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(new PointAwardResource($award->load(['house', 'event', 'rule'])));
    }

    /** One house's point history plus its standing from the rankings view. */
    public function housePoints(Request $request, House $house): JsonResponse
    {
        $ranking = HouseRanking::find($house->id);

        $query = PointAward::query()
            ->with(['event', 'rule'])
            ->where('house_id', $house->id);

        if ($request->query('voided') !== null) {
            $voided = filter_var($request->query('voided'), FILTER_VALIDATE_BOOLEAN);
            $query->{$voided ? 'whereNotNull' : 'whereNull'}('voided_at');
        }

        $perPage = ListQuery::perPage($request);

        $query->orderByDesc('awarded_at')->orderByDesc('id');
        ListQuery::sort($query, $request, ['awarded_at', 'points']);
        $rows = $query->paginate($perPage)->withQueryString();

        $awards = $rows->setCollection(
            $rows->getCollection()->map(fn (PointAward $a) => new PointAwardResource($a))
        );

        $response = ApiResponse::paginated($awards);

        // Attach the house standing derived from the view (never stored ad hoc).
        $payload = $response->getData(true);
        $payload['house'] = $ranking === null ? null : [
            'house_id' => (int) $ranking->house_id,
            'name' => $ranking->name,
            'total_points' => (int) $ranking->total_points,
            'rank' => (int) $ranking->rank,
        ];

        return response()->json($payload, $response->getStatusCode());
    }
}
