<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\EventStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreEventRequest;
use App\Http\Requests\Api\V1\UpdateEventRequest;
use App\Http\Requests\Api\V1\UpdateEventStatusRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\PointAward;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use App\Services\QrTokenService;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * House event management (Module 3). Reads are visible to every
 * authenticated role (drafts only to admins/creator); the qr_secret is
 * generated server-side at creation and never exposed — the qrToken
 * endpoint returns only the current rotating display token. Lifecycle
 * transitions follow EventStatus::allowedTransitions(); deletion is blocked
 * once attendance history references the event (constraints.md §4.3).
 */
class EventController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly QrTokenService $qr,
        private readonly NotificationService $notifications,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Event::class);

        $actor = $request->user();
        // Latest start first; the id breaks ties so pages never repeat or skip a row.
        $query = Event::query()->with('houses')->latest('starts_at')->latest('id');

        if (! $actor->isAdmin()) {
            $query->where(function ($w) use ($actor) {
                $w->where('status', '!=', EventStatus::Draft->value)
                    ->orWhere('created_by', $actor->id);
            });
        }

        if ($status = $request->query('status')) {
            if ($enum = EventStatus::tryFrom($status)) {
                $query->where('status', $enum->value);
            }
        }
        if ($houseId = $request->query('house_id')) {
            $query->whereHas('houses', fn ($w) => $w->where('houses.id', (int) $houseId));
        }
        // from = not finished before this moment (live and future events);
        // to = finished by this moment. A live event is never "past".
        if ($from = $request->query('from')) {
            $query->where('ends_at', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $query->where('ends_at', '<=', $to);
        }
        if ($search = ListQuery::search($request)) {
            $query->where('title', 'ilike', "%{$search}%");
        }

        $perPage = ListQuery::perPage($request);

        ListQuery::sort($query, $request, ['starts_at', 'ends_at', 'title', 'status', 'created_at']);
        $events = $query->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $events->setCollection($events->getCollection()->map(fn (Event $e) => new EventResource($e)))
        );
    }

    public function show(Request $request, Event $event): JsonResponse
    {
        $this->authorize('view', $event);

        $event->load('houses');

        return ApiResponse::ok(new EventResource($event));
    }

    public function store(StoreEventRequest $request): JsonResponse
    {
        $data = collect($request->validated())->except(['house_ids'])->filter(
            // Explicit nulls would defeat the NOT NULL defaults below.
            fn ($value, $key) => ! in_array($key, ['max_gps_accuracy_m', 'qr_rotation_secs'], true) || $value !== null
        )->all();

        $event = DB::transaction(function () use ($request, $data) {
            // Server-generated signing secret: set outside mass assignment and
            // present in the initial insert (NOT NULL); never sent to a client
            // (constraints.md §5).
            $event = (new Event($data + [
                'status' => EventStatus::Draft->value,
                'created_by' => $request->user()->id,
            ]))->forceFill(['qr_secret' => bin2hex(random_bytes(32))]);
            $event->save();
            $event->refresh(); // pick up column defaults (rotation, accuracy)

            $event->houses()->sync($request->houseIds());

            $this->recordAudit($request, 'event.create', $event, null, [
                'title' => $event->title,
                'status' => $event->status->value,
                'houses' => $request->houseIds(),
            ]);

            return $event;
        });

        return ApiResponse::created(new EventResource($event->load('houses')))
            ->header('Location', $request->url().'/'.$event->id);
    }

    public function update(UpdateEventRequest $request, Event $event): JsonResponse
    {
        $data = collect($request->validated())->except(['house_ids'])->filter(
            fn ($value, $key) => ! in_array($key, ['max_gps_accuracy_m', 'qr_rotation_secs'], true) || $value !== null
        )->all();

        $old = $event->only(array_keys($data));

        DB::transaction(function () use ($request, $event, $data, $old) {
            if ($data !== []) {
                $event->update($data);
            }

            if ($request->changesHouses()) {
                $event->houses()->sync($request->houseIds());
            }

            $this->recordAudit($request, 'event.update', $event, $old, $event->only(array_keys($data)));
        });

        return ApiResponse::ok(new EventResource($event->refresh()->load('houses')));
    }

    /** Lifecycle transition: publish, start, complete, cancel. */
    public function status(UpdateEventStatusRequest $request, Event $event): JsonResponse
    {
        $target = $request->targetStatus();

        if (! $event->status->canTransitionTo($target)) {
            throw new ConflictHttpException(
                "Event status cannot move from {$event->status->value} to {$target->value}."
            );
        }

        $old = ['status' => $event->status->value];

        DB::transaction(function () use ($request, $event, $target, $old) {
            $event->update(['status' => $target->value]);

            $this->recordAudit($request, 'event.status', $event, $old, ['status' => $target->value]);

            // Draft → scheduled is the event's public moment: fan out
            // "new event" notifications to the invited houses' audiences
            // inside the same transaction (Module 9, backend.md §4.9).
            if ($old['status'] === EventStatus::Draft->value && $target === EventStatus::Scheduled) {
                $this->notifications->notifyEventCreated($event);
            }
        });

        return ApiResponse::ok(new EventResource($event->refresh()->load('houses')));
    }

    /**
     * The current rotating QR value for venue display. Deliberately excludes
     * the signing secret — clients render the code, Laravel validates scans.
     */
    public function qrToken(Request $request, Event $event): JsonResponse
    {
        $this->authorize('displayQr', $event);

        return ApiResponse::ok(['event_id' => (int) $event->id] + $this->qr->current($event));
    }

    public function destroy(Request $request, Event $event): JsonResponse
    {
        $this->authorize('delete', $event);

        if ($event->attendance()->exists()) {
            throw new ConflictHttpException('The event has attendance history and cannot be deleted.');
        }

        if ($event->attempts()->exists() || PointAward::where('event_id', $event->id)->exists()) {
            throw new ConflictHttpException(
                'The event has check-in or point history and cannot be deleted. Cancel it instead.'
            );
        }

        DB::transaction(function () use ($request, $event) {
            $this->recordAudit($request, 'event.delete', $event, [
                'title' => $event->title,
                'status' => $event->status->value,
            ], null);

            $event->delete();
        });

        return ApiResponse::noContent();
    }

    private function recordAudit(Request $request, string $action, Event $event, ?array $old, ?array $new): void
    {
        $this->audit->record(
            actor: $request->user(),
            action: $action,
            entityType: 'event',
            entityId: (int) $event->id,
            old: $old,
            new: $new,
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );
    }
}
