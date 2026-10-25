<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Administrative user directory and account maintenance. Access is governed by
 * UserPolicy (administrators only) — enforced server-side, never by hiding UI.
 * Role/status changes are audited; an administrator can never demote or
 * deactivate their own account (lock-out guard).
 */
class UserController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $query = User::query()->orderBy('id');

        if ($search = $request->query('search')) {
            $query->where(function ($w) use ($search) {
                $w->where('full_name', 'ilike', "%{$search}%")
                    ->orWhere('email', 'ilike', "%{$search}%");
            });
        }

        if ($role = UserRole::tryFrom((string) $request->query('role'))) {
            $query->where('role', $role->value);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOL));
        }

        $perPage = min((int) $request->query('per_page', 25), 100);

        $users = $query->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $users->setCollection($users->getCollection()->map(fn (User $u) => new UserResource($u)))
        );
    }

    public function show(Request $request, User $user): JsonResponse
    {
        $this->authorize('view', $user);

        return ApiResponse::ok(new UserResource($user));
    }

    /** PATCH /api/v1/users/{user} — role, activation state, officer house. */
    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $data = $request->validated();

        if ($actor->id === $user->id) {
            if (array_key_exists('role', $data) && $data['role'] !== $user->role->value) {
                throw new ConflictHttpException('You cannot change your own role.');
            }

            if (array_key_exists('is_active', $data) && $data['is_active'] === false) {
                throw new ConflictHttpException('You cannot deactivate your own account.');
            }
        }

        // Keep the users_officer_has_house CHECK satisfied: only officers keep
        // a house reference, and the form request already requires one for them.
        $role = UserRole::tryFrom((string) ($data['role'] ?? $user->role->value)) ?? $user->role;
        if ($role !== UserRole::HouseOfficer) {
            $data['officer_house_id'] = null;
        }

        $old = [
            'role' => $user->role->value,
            'is_active' => $user->is_active,
            'officer_house_id' => $user->officer_house_id,
        ];

        DB::transaction(function () use ($request, $user, $data, $old) {
            if ($data !== []) {
                $user->update($data);
            }

            $this->audit->record(
                actor: $request->user(),
                action: 'user.update',
                entityType: 'user',
                entityId: (int) $user->id,
                old: $old,
                new: [
                    'role' => $user->role->value,
                    'is_active' => $user->is_active,
                    'officer_house_id' => $user->officer_house_id,
                ],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );
        });

        return ApiResponse::ok(new UserResource($user->refresh()));
    }
}
