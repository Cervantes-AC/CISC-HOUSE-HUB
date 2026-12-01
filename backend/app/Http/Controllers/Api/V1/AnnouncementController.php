<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreAnnouncementRequest;
use App\Http\Requests\Api\V1\UpdateAnnouncementRequest;
use App\Http\Resources\AnnouncementResource;
use App\Models\Announcement;
use App\Services\AnnouncementService;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Announcements (Module 9, backend.md §4.9/§6.2). The feed shows published,
 * unexpired announcements for the caller's audience: everyone sees general
 * (all-house) items, officers and students additionally see their own
 * house's; faculty see every house's published notices; admins see
 * everything including drafts and archived history. Publishing and
 * archiving are explicit POST actions handled transactionally with audit +
 * notification fan-out in AnnouncementService.
 */
class AnnouncementController extends Controller
{
    public function __construct(private readonly AnnouncementService $announcements) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Announcement::class);

        $actor = $request->user();
        $query = Announcement::query()->with(['house', 'author']);

        if ($actor->isAdmin()) {
            // Admin default: everything still relevant (drafts included);
            // archived history is one explicit filter away.
            match ($request->query('status')) {
                'all' => null,
                'draft' => $query->whereNull('published_at'),
                'active' => $query->whereNotNull('published_at')
                    ->where(fn ($w) => $w->whereNull('expires_at')->orWhere('expires_at', '>', now())),
                'archived' => $query->whereNotNull('published_at')
                    ->where('expires_at', '<=', now()),
                default => $query->where(fn ($w) => $w
                    ->whereNull('published_at')
                    ->orWhereNull('expires_at')
                    ->orWhere('expires_at', '>', now())),
            };
        } else {
            $query->whereNotNull('published_at')
                ->where(fn ($w) => $w->whereNull('expires_at')->orWhere('expires_at', '>', now()));

            if ($actor->isHouseOfficer() && $actor->officer_house_id !== null) {
                $query->where(fn ($w) => $w
                    ->whereNull('house_id')
                    ->orWhere('house_id', (int) $actor->officer_house_id));
            } elseif ($actor->isStudent()) {
                $houseId = $actor->student()->first()?->currentHouseAssignment?->house_id;

                $query->where(fn ($w) => $w
                    ->whereNull('house_id')
                    ->when($houseId !== null, fn ($x) => $x->orWhere('house_id', (int) $houseId)));
            }
            // Faculty (and any other staff role) see all published houses.
        }

        if ($request->query('pinned') !== null && filter_var($request->query('pinned'), FILTER_VALIDATE_BOOLEAN)) {
            $query->where('is_pinned', true);
        }
        if ($houseId = $request->query('house_id')) {
            $query->where('house_id', (int) $houseId);
        }

        $perPage = ListQuery::perPage($request);

        $query
            ->orderByDesc('is_pinned')
            ->orderByDesc('published_at')
            ->orderByDesc('id');
        ListQuery::sort($query, $request, ['published_at', 'created_at', 'title']);
        $feed = $query
            ->paginate($perPage)
            ->withQueryString();

        return ApiResponse::paginated(
            $feed->setCollection($feed->getCollection()->map(fn (Announcement $a) => new AnnouncementResource($a)))
        );
    }

    public function show(Request $request, Announcement $announcement): JsonResponse
    {
        $this->authorize('view', $announcement);

        return ApiResponse::ok(new AnnouncementResource($announcement->load(['house', 'author'])));
    }

    public function store(StoreAnnouncementRequest $request): JsonResponse
    {
        $announcement = $this->announcements->create(
            $request->user(),
            $request->validated(),
            $request->ip(),
            $request->header('X-Client-Platform'),
        );

        return ApiResponse::created(new AnnouncementResource($announcement->load(['house', 'author'])))
            ->header('Location', $request->url().'/'.$announcement->id);
    }

    public function update(UpdateAnnouncementRequest $request, Announcement $announcement): JsonResponse
    {
        $updated = $this->announcements->update(
            $request->user(),
            $announcement,
            $request->validated(),
            $request->ip(),
            $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(new AnnouncementResource($updated->load(['house', 'author'])));
    }

    public function publish(Request $request, Announcement $announcement): JsonResponse
    {
        $this->authorize('publish', $announcement);

        $published = $this->announcements->publish(
            $request->user(),
            $announcement,
            $request->ip(),
            $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(new AnnouncementResource($published->load(['house', 'author'])));
    }

    public function archive(Request $request, Announcement $announcement): JsonResponse
    {
        $this->authorize('archive', $announcement);

        $archived = $this->announcements->archive(
            $request->user(),
            $announcement,
            $request->ip(),
            $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(new AnnouncementResource($archived->load(['house', 'author'])));
    }
}
