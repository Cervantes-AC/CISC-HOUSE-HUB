<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreHouseRequest;
use App\Http\Requests\Api\V1\UpdateHouseRequest;
use App\Http\Resources\HouseResource;
use App\Models\House;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * House management (Module 2). The roster is readable by any authenticated
 * user; only administrators create, edit or remove houses. Deleting a house
 * that still has assignment history is refused (409) — history is immutable.
 */
class HouseController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', House::class);

        $perPage = ListQuery::perPage($request);

        $query = House::query()->orderBy('id');
        ListQuery::sort($query, $request, ['name', 'created_at']);
        $houses = $query->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $houses->setCollection($houses->getCollection()->map(fn (House $h) => new HouseResource($h)))
        );
    }

    public function show(Request $request, House $house): JsonResponse
    {
        $this->authorize('view', $house);

        return ApiResponse::ok(new HouseResource($house));
    }

    public function store(StoreHouseRequest $request): JsonResponse
    {
        $house = DB::transaction(function () use ($request) {
            $house = House::create($request->validated());

            $this->recordAudit($request, 'house.create', $house, null, ['name' => $house->name, 'color_hex' => $house->color_hex]);

            return $house;
        });

        return ApiResponse::created(new HouseResource($house))
            ->header('Location', $request->url().'/'.$house->id);
    }

    public function update(UpdateHouseRequest $request, House $house): JsonResponse
    {
        $old = $house->only(['name', 'color_hex', 'motto', 'description']);

        $house = DB::transaction(function () use ($request, $house, $old) {
            $house->update($request->validated());

            $this->recordAudit($request, 'house.update', $house, $old, $house->only(['name', 'color_hex', 'motto', 'description']));

            return $house;
        });

        return ApiResponse::ok(new HouseResource($house->refresh()));
    }

    public function destroy(Request $request, House $house): JsonResponse
    {
        $this->authorize('delete', $house);

        if ($house->assignments()->exists()) {
            throw new ConflictHttpException('This house has assignment history and cannot be deleted.');
        }

        // event_houses cascades with its event only, so these rows would block the delete.
        foreach (['event_houses', 'attendance', 'point_awards', 'announcements'] as $table) {
            if (DB::table($table)->where('house_id', $house->id)->exists()) {
                throw new ConflictHttpException('This house has events, points or announcements and cannot be deleted.');
            }
        }

        if (DB::table('users')->where('officer_house_id', $house->id)->exists()) {
            throw new ConflictHttpException('This house still has an officer and cannot be deleted.');
        }

        DB::transaction(function () use ($request, $house) {
            $this->recordAudit($request, 'house.delete', $house, ['name' => $house->name], null);
            $house->delete();
        });

        return ApiResponse::noContent();
    }

    private function recordAudit(Request $request, string $action, House $house, ?array $old, ?array $new): void
    {
        $this->audit->record(
            actor: $request->user(),
            action: $action,
            entityType: 'house',
            entityId: (int) $house->id,
            old: $old,
            new: $new,
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );
    }
}
