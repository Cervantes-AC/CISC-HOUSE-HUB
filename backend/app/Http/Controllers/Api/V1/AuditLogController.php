<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Audit trail reads (backend.md §6.2: "restricted to authorized roles" —
 * the AuditLogPolicy admits administrators only). The table itself is
 * append-only at the database level; this is a pure read surface with
 * whitelisted filters and capped pagination like every other list.
 */
class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', AuditLog::class);

        $query = AuditLog::query()->with('actor');

        if ($action = $request->query('action')) {
            $query->where('action', $action);
        }
        if ($entityType = $request->query('entity_type')) {
            $query->where('entity_type', $entityType);
        }
        if ($entityId = $request->query('entity_id')) {
            $query->where('entity_id', (int) $entityId);
        }
        if ($actorId = $request->query('actor_user_id')) {
            $query->where('actor_user_id', (int) $actorId);
        }
        if ($from = $request->query('from')) {
            $query->where('created_at', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $query->where('created_at', '<=', $to);
        }

        $perPage = ListQuery::perPage($request);

        $query->orderByDesc('created_at')->orderByDesc('id');
        ListQuery::sort($query, $request, ['created_at']);
        $logs = $query
            ->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $logs->setCollection($logs->getCollection()->map(fn (AuditLog $l) => new AuditLogResource($l)))
        );
    }

    public function show(Request $request, AuditLog $auditLog): JsonResponse
    {
        $this->authorize('view', $auditLog);

        return ApiResponse::ok(new AuditLogResource($auditLog->load('actor')));
    }
}
