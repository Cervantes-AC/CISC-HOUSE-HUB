<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AssignHouseRequest;
use App\Http\Resources\HouseAssignmentResource;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Services\HouseAssignmentService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * House assignment / transfer endpoints (Module 4). Assignment history is
 * immutable — there is no update or delete here. The transactional workflow
 * (close the open row, open a new one, audit) lives in HouseAssignmentService,
 * keeping this controller thin.
 */
class HouseAssignmentController extends Controller
{
    public function __construct(private readonly HouseAssignmentService $assignments) {}

    /** Create an assignment; if one is already open this performs a transfer. */
    public function store(AssignHouseRequest $request): JsonResponse
    {
        $assignment = $this->assignments->assign(
            student: $request->student(),
            houseId: $request->houseId(),
            actor: $request->user(),
            reason: $request->reason(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::created(new HouseAssignmentResource($assignment->load('house')));
    }

    public function show(Request $request, HouseAssignment $houseAssignment): JsonResponse
    {
        $this->authorize('view', $houseAssignment);

        return ApiResponse::ok(new HouseAssignmentResource($houseAssignment->load('house')));
    }

    /** Full assignment history for a student (newest first), paginated. */
    public function index(Request $request, Student $student): JsonResponse
    {
        $this->authorize('view', $student);

        $perPage = min((int) $request->query('per_page', 25), 100);

        $history = $student->assignments()
            ->with('house')
            ->orderByDesc('assigned_at')
            ->paginate($perPage)
            ->withQueryString();

        return ApiResponse::paginated(
            $history->setCollection($history->getCollection()->map(fn (HouseAssignment $a) => new HouseAssignmentResource($a)))
        );
    }
}
