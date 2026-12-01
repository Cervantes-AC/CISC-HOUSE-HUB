<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\QrCheckInRequest;
use App\Http\Requests\Api\V1\RecordAttendanceRequest;
use App\Http\Resources\AttendanceResource;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\Student;
use App\Services\AttendanceService;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Attendance for house events (Module 4). Listing is role-scoped: students
 * see only their own rows, an officer only their house's rows, admins and
 * faculty everything for the event. Manual writes and QR check-ins delegate
 * to AttendanceService, which runs them inside DB::transaction with their
 * audit entry; corrections remove the row but keep its audit trail.
 */
class AttendanceController extends Controller
{
    public function __construct(private readonly AttendanceService $service) {}

    public function index(Request $request, Event $event): JsonResponse
    {
        $this->authorize('view', $event);

        $actor = $request->user();
        $query = $event->attendance()->with(['student', 'house']);

        if ($actor->isStudent()) {
            $query->whereIn('student_id', Student::query()->where('user_id', $actor->id)->pluck('id'));
        } elseif ($actor->isHouseOfficer()) {
            $query->where('house_id', $actor->officer_house_id);
        }

        if ($method = $request->query('method')) {
            $query->where('method', $method);
        }
        if ($houseId = $request->query('house_id')) {
            $query->where('house_id', (int) $houseId);
        }

        $perPage = ListQuery::perPage($request);

        $query->orderBy('checked_in_at');
        ListQuery::sort($query, $request, ['checked_in_at']);
        $rows = $query->paginate($perPage)->withQueryString();

        return ApiResponse::paginated(
            $rows->setCollection($rows->getCollection()->map(fn (Attendance $a) => new AttendanceResource($a)))
        );
    }

    /** Per-house attendance summary for one event (backend.md §4.4). */
    public function summary(Request $request, Event $event): JsonResponse
    {
        $this->authorize('view', $event);

        $counts = $event->attendance()
            ->selectRaw('house_id, COUNT(*)::int AS present')
            ->groupBy('house_id')
            ->orderBy('house_id')
            ->get();

        return ApiResponse::ok([
            'event_id' => (int) $event->id,
            'total' => $counts->sum('present'),
            'by_house' => $counts->map(fn ($row) => [
                'house_id' => (int) $row->house_id,
                'present' => (int) $row->present,
            ])->all(),
        ]);
    }

    /** Manual attendance record by an admin or officer. */
    public function mine(Request $request): JsonResponse
    {
        abort_unless($request->user()->isStudent(), 403, 'Only students have attendance of their own.');

        $query = Attendance::query()
            ->with(['event', 'house'])
            ->whereIn('student_id', Student::query()->where('user_id', $request->user()->id)->select('id'))
            ->orderByDesc('checked_in_at')
            ->orderByDesc('id');

        $rows = $query->paginate(ListQuery::perPage($request))->withQueryString();

        return ApiResponse::paginated(
            $rows->setCollection($rows->getCollection()->map(fn (Attendance $a) => new AttendanceResource($a)))
        );
    }

    public function store(RecordAttendanceRequest $request, Event $event): JsonResponse
    {
        $attendance = $this->service->recordManual(
            event: $event,
            student: $request->student(),
            actor: $request->user(),
            reason: $request->reason(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::created(new AttendanceResource($attendance->load(['student', 'house'])));
    }

    /**
     * Server-validated QR + geofence check-in for the scanning student.
     * Rate-limited (throttle:check-in); every attempt is traceable in
     * attendance_attempts whether accepted or rejected.
     */
    public function verify(QrCheckInRequest $request): JsonResponse
    {
        $attendance = $this->service->verify(
            event: $request->event(),
            actor: $request->user(),
            token: $request->token(),
            latitude: $request->latitude(),
            longitude: $request->longitude(),
            gpsAccuracy: $request->gpsAccuracy(),
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::created(new AttendanceResource($attendance->load(['student', 'house'])));
    }

    /** Correction: remove an attendance record (audited, reason required). */
    public function destroy(Request $request, Attendance $attendance): JsonResponse
    {
        $this->authorize('correct', $attendance);

        $validated = $request->validate(['reason' => ['required', 'string', 'max:300']]);

        $this->service->remove(
            attendance: $attendance,
            actor: $request->user(),
            reason: $validated['reason'],
            ip: $request->ip(),
            platform: $request->header('X-Client-Platform'),
        );

        return ApiResponse::noContent();
    }
}
