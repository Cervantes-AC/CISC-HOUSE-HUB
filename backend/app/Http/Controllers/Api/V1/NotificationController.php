<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\MarkNotificationReadRequest;
use App\Http\Resources\NotificationResource;
use App\Models\Notification;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Notification inbox (Module 9, backend.md §6.2: "Only own notifications").
 * Every query is hard-scoped to the authenticated user — even admins
 * cannot list another user's inbox; the policy repeats the ownership check
 * for single-row access so the rule holds through every path.
 */
class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Notification::class);

        $query = Notification::query()->where('user_id', $request->user()->id);

        if ($request->query('unread') !== null && filter_var($request->query('unread'), FILTER_VALIDATE_BOOLEAN)) {
            $query->whereNull('read_at');
        }
        if ($type = $request->query('type')) {
            if ($enum = NotificationType::tryFrom($type)) {
                $query->where('type', $enum->value);
            }
        }

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->count();

        $perPage = ListQuery::perPage($request);

        $query
            ->orderByDesc('scheduled_for')
            ->orderByDesc('id');
        ListQuery::sort($query, $request, ['scheduled_for', 'created_at']);
        $inbox = $query
            ->paginate($perPage)
            ->withQueryString();

        $response = ApiResponse::paginated(
            $inbox->setCollection($inbox->getCollection()->map(fn (Notification $n) => new NotificationResource($n)))
        );

        // Unread badge helper alongside the standard pagination meta.
        $payload = $response->getData(true);
        $payload['meta']['unread_count'] = $unreadCount;

        return response()->json($payload, JsonResponse::HTTP_OK);
    }

    public function show(Request $request, Notification $notification): JsonResponse
    {
        $this->authorize('view', $notification);

        return ApiResponse::ok(new NotificationResource($notification));
    }

    /** PATCH /notifications/{id} — set read_at once; idempotent. */
    public function markRead(MarkNotificationReadRequest $request, Notification $notification): JsonResponse
    {
        if (! $notification->isRead()) {
            $notification->forceFill(['read_at' => now()])->save();
        }

        return ApiResponse::ok(new NotificationResource($notification));
    }

    /** Convenience: mark the caller's whole inbox read in one statement. */
    public function markAllRead(Request $request): JsonResponse
    {
        $updated = Notification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return ApiResponse::ok(['marked_read' => $updated]);
    }
}
