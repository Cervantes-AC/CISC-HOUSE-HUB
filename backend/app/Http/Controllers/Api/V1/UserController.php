<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Administrative user directory. Access is governed by UserPolicy::viewAny
 * (administrators only) — enforced server-side, never by hiding UI.
 */
class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $perPage = min((int) $request->query('per_page', 25), 100);

        $users = User::query()
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();

        return ApiResponse::paginated(
            $users->setCollection($users->getCollection()->map(fn (User $u) => new UserResource($u)))
        );
    }
}
