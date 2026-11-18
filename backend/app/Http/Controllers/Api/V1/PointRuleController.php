<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StorePointRuleRequest;
use App\Http\Requests\Api\V1\UpdatePointRuleRequest;
use App\Http\Resources\PointRuleResource;
use App\Models\PointRule;
use App\Services\PointService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Point rules (Module 5). Reads are open to every authenticated role so
 * award reasons stay transparent; writes are admin-only and run through
 * PointService (transaction + audit). Retired rules are deactivated,
 * never deleted (they are referenced by the ledger).
 */
class PointRuleController extends Controller
{
    public function __construct(private readonly PointService $service) {}

    /**
     * List rules alphabetically. `?active=1|0` narrows the list to active or
     * retired rules; omitting it (or sending a non-boolean) returns both.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', PointRule::class);

        $query = PointRule::query()->with('creator');

        if ($request->query('active') !== null) {
            $query->where('is_active', filter_var($request->query('active'), FILTER_VALIDATE_BOOLEAN));
        }

        $rules = $query->orderBy('name')->get();

        return ApiResponse::ok(PointRuleResource::collection($rules));
    }

    public function store(StorePointRuleRequest $request): JsonResponse
    {
        $rule = $this->service->createRule(
            actor: $request->user(),
            data: $request->validated(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::created(new PointRuleResource($rule->load('creator')));
    }

    public function update(UpdatePointRuleRequest $request, PointRule $pointRule): JsonResponse
    {
        $rule = $this->service->updateRule(
            actor: $request->user(),
            rule: $pointRule,
            data: $request->validated(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(new PointRuleResource($rule->load('creator')));
    }
}
