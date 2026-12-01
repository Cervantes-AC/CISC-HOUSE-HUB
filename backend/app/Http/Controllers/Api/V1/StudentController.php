<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreStudentRequest;
use App\Http\Requests\Api\V1\UpdateStudentRequest;
use App\Http\Resources\StudentResource;
use App\Models\Student;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Student record management (Module 1). Reads are policy-scoped by role; every
 * write is administrator-only, uses a Form Request, and is audit-logged inside
 * the same transaction (coding-standards §3.2, §7). Deletion deactivates —
 * students are never hard-deleted (constraints.md §4.8).
 */
class StudentController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Student::class);

        $query = Student::query()->with('currentHouseAssignment.house');

        if ($search = ListQuery::search($request)) {
            $query->where(function ($w) use ($search) {
                $w->where('student_number', 'ilike', "%{$search}%")
                    ->orWhere('last_name', 'ilike', "%{$search}%")
                    ->orWhere('first_name', 'ilike', "%{$search}%");
            });
        }
        if ($course = $request->query('course')) {
            $query->where('course', $course);
        }
        if ($yearLevel = $request->query('year_level')) {
            $query->where('year_level', (int) $yearLevel);
        }
        if ($request->has('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOL));
        }
        if ($houseId = $request->query('house_id')) {
            $query->whereHas('currentHouseAssignment', fn ($w) => $w->where('house_id', (int) $houseId));
        }

        $perPage = ListQuery::perPage($request);

        $query->orderBy('id');
        ListQuery::sort($query, $request, ['student_number', 'last_name', 'first_name', 'course', 'year_level', 'created_at']);
        $students = $query->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $students->setCollection($students->getCollection()->map(fn (Student $s) => new StudentResource($s)))
        );
    }

    public function show(Request $request, Student $student): JsonResponse
    {
        $this->authorize('view', $student);

        $student->load('currentHouseAssignment.house');

        return ApiResponse::ok(new StudentResource($student));
    }

    public function store(StoreStudentRequest $request): JsonResponse
    {
        $student = DB::transaction(function () use ($request) {
            $student = Student::create($request->validated())->refresh(); // pick up column defaults (is_active)

            $this->recordAudit($request, 'student.create', $student, null, [
                'student_number' => $student->student_number,
                'is_active' => $student->is_active,
            ]);

            return $student;
        });

        return ApiResponse::created(new StudentResource($student))
            ->header('Location', $request->url().'/'.$student->id);
    }

    public function update(UpdateStudentRequest $request, Student $student): JsonResponse
    {
        $data = $request->validated();
        $wantsActive = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : null;
        unset($data['is_active']);

        $old = $student->only(['student_number', 'first_name', 'middle_name', 'last_name', 'course', 'year_level', 'is_active']);

        DB::transaction(function () use ($request, $student, $data, $wantsActive, $old) {
            if ($data !== []) {
                $student->update($data);
            }

            // Reconcile the two columns the students_deactivation_consistent
            // CHECK depends on, rather than assigning is_active blindly.
            if ($wantsActive === true) {
                $student->reactivate();
            } elseif ($wantsActive === false) {
                $student->deactivate();
            }

            $this->recordAudit($request, 'student.update', $student, $old, [
                'student_number' => $student->student_number,
                'course' => $student->course,
                'year_level' => $student->year_level,
                'is_active' => $student->is_active,
            ]);
        });

        return ApiResponse::ok(new StudentResource($student->refresh()));
    }

    /** Soft delete: deactivate the student, never remove the row. */
    public function destroy(Request $request, Student $student): JsonResponse
    {
        $this->authorize('delete', $student);

        DB::transaction(function () use ($request, $student) {
            $old = ['is_active' => $student->is_active];
            $student->deactivate();
            $this->recordAudit($request, 'student.deactivate', $student, $old, ['is_active' => false]);
        });

        return ApiResponse::ok(new StudentResource($student->refresh()));
    }

    private function recordAudit(Request $request, string $action, Student $student, ?array $old, ?array $new): void
    {
        $this->audit->record(
            actor: $request->user(),
            action: $action,
            entityType: 'student',
            entityId: (int) $student->id,
            old: $old,
            new: $new,
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );
    }
}
