<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\AccountStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\LinkStudentRecordRequest;
use App\Http\Requests\Api\V1\RejectUserRequest;
use App\Http\Requests\Api\V1\StoreUserRequest;
use App\Http\Requests\Api\V1\SuspendUserRequest;
use App\Http\Requests\Api\V1\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\Student;
use App\Models\User;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Administrative user directory and account maintenance. Access is governed by
 * UserPolicy (administrators only, tightened to admin-or-self reads per D-12) —
 * enforced server-side, never by hiding UI.
 *
 * Role and status changes are audited; an administrator can never demote or
 * deactivate their own account (self lock-out guard), and no change is allowed
 * that would leave the system with zero active administrators (D-09). Revoking
 * an account also terminates its live sessions immediately (D-06).
 */
class UserController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $query = User::query()->orderBy('id');

        if ($search = ListQuery::search($request)) {
            $query->where(function ($w) use ($search) {
                $w->where('full_name', 'ilike', "%{$search}%")
                    ->orWhere('email', 'ilike', "%{$search}%");
            });
        }

        if ($role = UserRole::tryFrom((string) $request->query('role'))) {
            $query->where('role', $role->value);
        }

        // Pending-approval queue and lifecycle filtering (D-08): the new
        // discriminated status, alongside the legacy is_active filter.
        if ($status = AccountStatus::tryFrom((string) $request->query('account_status'))) {
            $query->where('account_status', $status->value);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOL));
        }

        // Staff scope is the current scalar `officer_house_id`, deliberately NOT
        // the student `house_assignments` history table: the two answer different
        // questions ("who manages this house now" vs "which house is this
        // student in, and when"). Merging them would destroy the audit trail
        // (D-13); multi-house staff remains unconfirmed, so no array is assumed.
        if ($houseId = $request->query('officer_house_id')) {
            $query->where('officer_house_id', (int) $houseId);
        }

        $perPage = ListQuery::perPage($request);

        ListQuery::sort($query, $request, ['full_name', 'email', 'role', 'created_at', 'last_login_at']);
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

    /**
     * POST /api/v1/users — administrator creates an account (D-07).
     * No password is set (D-10); a broker reset link activates it separately.
     */
    public function store(StoreUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $actor = $request->user();

        $user = DB::transaction(function () use ($request, $actor, $data) {
            $user = User::create([
                'email' => $request->email(),
                // Unusable placeholder: nobody knows this value, so the account
                // cannot authenticate until a broker reset sets a real password.
                'password_hash' => bin2hex(random_bytes(24)),
                'full_name' => $request->fullName(),
                'role' => UserRole::tryFrom((string) $data['role']),
                'officer_house_id' => $data['officer_house_id'] ?? null,
                // Least-privilege default: created inactive/pending until approved.
                'account_status' => AccountStatus::Pending,
            ]);

            $this->audit->record(
                actor: $actor,
                action: 'user.create',
                entityType: 'user',
                entityId: (int) $user->id,
                new: ['email' => $user->email, 'role' => $user->role->value, 'account_status' => $user->account_status->value],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );

            return $user;
        });

        return ApiResponse::created(new UserResource($user))
            ->header('Location', $request->url().'/'.$user->id);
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

        // D-09: refuse any change that would leave the system with no active
        // administrator — demoting the last admin or deactivating them.
        $leavesAdmin = $role === UserRole::Admin;
        $staysActive = ! array_key_exists('is_active', $data) || $data['is_active'] !== false;
        $removesAdmin = $user->isAdmin() && $user->is_active && (! $leavesAdmin || ! $staysActive);

        $old = [
            'role' => $user->role->value,
            'is_active' => $user->is_active,
            'officer_house_id' => $user->officer_house_id,
            'account_status' => $user->account_status?->value,
        ];

        $deactivating = array_key_exists('is_active', $data) && $data['is_active'] === false;

        DB::transaction(function () use ($request, $user, $data, $old, $deactivating, $removesAdmin) {
            if ($removesAdmin) {
                $this->guardLastActiveAdmin($user);
            }

            if ($data !== []) {
                $user->update($data);
            }

            if ($deactivating) {
                $user->revokeAccess();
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
                    'account_status' => $user->account_status?->value,
                ],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );
        });

        return ApiResponse::ok(new UserResource($user->refresh()));
    }

    /**
     * POST /api/v1/users/{user}/approve — activate a pending/rejected account
     * (D-08). Audited as user.approved; the legacy PATCH path is unchanged.
     */
    public function approve(Request $request, User $user): JsonResponse
    {
        $this->authorize('approve', $user);
        $actor = $request->user();

        if ($user->account_status === AccountStatus::Active) {
            throw new ConflictHttpException('This account is already active.');
        }

        DB::transaction(function () use ($request, $user, $actor) {
            $old = $user->account_status?->value;
            $user->markStatus(AccountStatus::Active, $actor->id);
            $user->save();

            $this->audit->record(
                actor: $actor,
                action: 'user.approved',
                entityType: 'user',
                entityId: (int) $user->id,
                old: ['account_status' => $old],
                new: ['account_status' => $user->account_status->value, 'is_active' => true],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );
        });

        return ApiResponse::ok(new UserResource($user->refresh()));
    }

    /**
     * POST /api/v1/users/{user}/reject — deactivate with a mandatory reason
     * (D-08). Never deletes the account. Revokes live sessions (D-06).
     */
    public function reject(RejectUserRequest $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $reason = $request->reason();

        if ($user->account_status === AccountStatus::Deactivated) {
            throw new ConflictHttpException('This account is already deactivated.');
        }

        if ($actor->id === $user->id) {
            throw new ConflictHttpException('You cannot reject your own account.');
        }

        DB::transaction(function () use ($request, $user, $actor, $reason) {
            if ($user->isAdmin() && $user->is_active) {
                $this->guardLastActiveAdmin($user);
            }

            $old = $user->account_status?->value;
            $user->markStatus(AccountStatus::Deactivated, $actor->id, $reason);
            $user->save();
            $user->revokeAccess();

            $this->audit->record(
                actor: $actor,
                action: 'user.rejected',
                entityType: 'user',
                entityId: (int) $user->id,
                old: ['account_status' => $old],
                new: ['account_status' => $user->account_status->value, 'reason' => $reason],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );
        });

        return ApiResponse::ok(new UserResource($user->refresh()));
    }

    /**
     * POST /api/v1/users/{user}/suspend — temporarily withdraw access (D-05).
     * Suspension is the reversible sibling of rejection: identity, role and
     * history stay intact, `is_active` drops to false (which also locks the
     * legacy login path and the `active` middleware), and only an administrator
     * can put it back. The account is never deleted.
     */
    public function suspend(SuspendUserRequest $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $reason = $request->reason();

        if ($user->account_status === AccountStatus::Suspended) {
            throw new ConflictHttpException('This account is already suspended.');
        }

        DB::transaction(function () use ($request, $user, $actor, $reason) {
            // D-09: the last active administrator cannot be suspended, or nobody
            // would be left able to lift the suspension.
            if ($user->isAdmin() && $user->is_active) {
                $this->guardLastActiveAdmin($user);
            }

            $old = $user->account_status?->value;
            $user->markStatus(AccountStatus::Suspended, $actor->id, $reason);
            $user->save();
            $user->revokeAccess();

            $this->audit->record(
                actor: $actor,
                action: 'user.suspended',
                entityType: 'user',
                entityId: (int) $user->id,
                old: ['account_status' => $old],
                new: ['account_status' => $user->account_status->value, 'reason' => $reason],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );
        });

        return ApiResponse::ok(new UserResource($user->refresh()));
    }

    /**
     * POST /api/v1/users/{user}/reactivate — restore a suspended or deactivated
     * account (D-05). Restoring clears the stored reason so a stale explanation
     * cannot shadow the new state; the act itself is audited.
     */
    public function reactivate(Request $request, User $user): JsonResponse
    {
        $this->authorize('reactivate', $user);
        $actor = $request->user();

        if ($user->account_status === AccountStatus::Active) {
            throw new ConflictHttpException('This account is already active.');
        }

        DB::transaction(function () use ($request, $user, $actor) {
            $old = $user->account_status?->value;
            $user->markStatus(AccountStatus::Active, $actor->id, null);
            $user->save();

            $this->audit->record(
                actor: $actor,
                action: 'user.reactivated',
                entityType: 'user',
                entityId: (int) $user->id,
                old: ['account_status' => $old],
                new: ['account_status' => $user->account_status->value, 'is_active' => true],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );
        });

        return ApiResponse::ok(new UserResource($user->refresh()));
    }

    /**
     * POST /api/v1/users/{user}/send-password-reset — admin-triggered broker
     * reset (D-11). Audited; the reset link/token is never returned in the body.
     */
    public function sendPasswordReset(Request $request, User $user): JsonResponse
    {
        $this->authorize('sendPasswordReset', $user);
        $actor = $request->user();

        Password::sendResetLink(['email' => $user->email]);

        $this->audit->record(
            actor: $actor,
            action: 'user.password_reset_requested',
            entityType: 'user',
            entityId: (int) $user->id,
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::ok(null, 'A password reset link has been sent to the account holder.');
    }

    /**
     * POST /api/v1/users/{user}/link-student-record — provision the students
     * row for an approved member that lacks one (D-17, finding A-7).
     */
    public function linkStudentRecord(LinkStudentRecordRequest $request, User $user): JsonResponse
    {
        $actor = $request->user();

        if (Student::where('user_id', $user->id)->exists()) {
            throw new ConflictHttpException('This account already has a linked student record.');
        }

        $data = $request->validated();
        $names = $request->names();

        $student = DB::transaction(function () use ($request, $user, $actor, $data, $names) {
            $student = Student::create([
                'student_number' => $data['student_number'],
                'user_id' => $user->id,
                'first_name' => $names['first_name'],
                'middle_name' => $names['middle_name'],
                'last_name' => $names['last_name'],
                'course' => $data['course'],
                'year_level' => $data['year_level'],
                'is_active' => true,
            ]);

            $this->audit->record(
                actor: $actor,
                action: 'student.record_linked',
                entityType: 'student',
                entityId: (int) $student->id,
                new: ['user_id' => $user->id, 'student_number' => $student->student_number],
                ip: $request->ip(),
                platform: $request->header('X-Client-Platform'),
            );

            return $student;
        });

        return ApiResponse::created(['student' => [
            'id' => $student->id,
            'student_number' => $student->student_number,
            'user_id' => $student->user_id,
        ]]);
    }

    /**
     * Throw 409 if deactivating/demoting $user would leave zero active admins.
     * Call inside the transaction that makes the change: the row locks make a
     * simultaneous removal wait, then see this one.
     */
    private function guardLastActiveAdmin(User $user): void
    {
        $activeAdminIds = User::query()
            ->where('role', UserRole::Admin->value)
            ->where('is_active', true)
            ->orderBy('id') // one lock order, so two removals cannot deadlock
            ->lockForUpdate()
            ->pluck('id');

        if ($activeAdminIds->reject(fn ($id) => (int) $id === (int) $user->id)->isEmpty()) {
            throw new ConflictHttpException('This is the last active administrator; the system cannot be left without one.');
        }
    }
}
