<?php

namespace App\Services;

use App\Models\Student;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Reporting aggregates (Module 8, backend.md §4.6): student lists by
 * house, membership by course/year level, and attendance reports with
 * rates. Read-only — every figure derives from source records at query
 * time, so a report can never diverge from the ledger it summarises
 * (backend.md §12 phase 8: "Reports match source records").
 */
class ReportService
{
    /**
     * Membership snapshot: per-house counts, course × year-level summary
     * and the (paginated) roster. $scopeHouseId is the effective house
     * filter — the caller has already resolved officer scoping.
     *
     * @return array{houses: list<array<string, mixed>>, by_course_year: list<array<string, mixed>>, roster: LengthAwarePaginator}
     */
    public function membership(?int $scopeHouseId, ?string $course, ?int $yearLevel, int $perPage): array
    {
        $base = fn () => DB::table('students')
            ->join('house_assignments', 'house_assignments.student_id', '=', 'students.id')
            ->whereNull('house_assignments.ended_at')
            ->where('students.is_active', true)
            ->when($scopeHouseId, fn ($q) => $q->where('house_assignments.house_id', $scopeHouseId))
            ->when($course, fn ($q) => $q->where('students.course', $course))
            ->when($yearLevel, fn ($q) => $q->where('students.year_level', $yearLevel));

        $houses = $base()
            ->join('houses', 'houses.id', '=', 'house_assignments.house_id')
            ->select('houses.id as house_id', 'houses.name', DB::raw('COUNT(*) as members'))
            ->groupBy('houses.id', 'houses.name')
            ->orderBy('houses.name')
            ->get()
            ->map(fn ($row) => [
                'house_id' => (int) $row->house_id,
                'name' => $row->name,
                'members' => (int) $row->members,
            ])
            ->all();

        $byCourseYear = $base()
            ->select('students.course', 'students.year_level', DB::raw('COUNT(*) as members'))
            ->groupBy('students.course', 'students.year_level')
            ->orderBy('students.course')
            ->orderBy('students.year_level')
            ->get()
            ->map(fn ($row) => [
                'course' => $row->course,
                'year_level' => (int) $row->year_level,
                'members' => (int) $row->members,
            ])
            ->all();

        // Roster reuses the Eloquent path so the StudentPolicy-visible
        // field subset (via the controller mapping) stays consistent.
        $roster = Student::query()
            ->with('currentHouseAssignment.house')
            ->where('is_active', true)
            ->whereHas('assignments', fn ($q) => $q->whereNull('ended_at'))
            ->when($scopeHouseId, fn ($q) => $q->whereHas('assignments', fn ($w) => $w->whereNull('ended_at')->where('house_id', $scopeHouseId)))
            ->when($course, fn ($q) => $q->where('course', $course))
            ->when($yearLevel, fn ($q) => $q->where('year_level', $yearLevel))
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->paginate($perPage)
            ->withQueryString();

        return ['houses' => $houses, 'by_course_year' => $byCourseYear, 'roster' => $roster];
    }

    /**
     * Attendance report for a bounded window. Rates compare recorded
     * check-ins against students whose assignment covered the event at
     * its own start instant (history-aware denominator, not today's
     * roster).
     *
     * @return array<string, mixed>
     */
    public function attendance(
        Carbon $from,
        Carbon $to,
        ?int $houseId,
        ?int $eventId,
        ?string $method,
    ): array {
        $rows = DB::table('attendance')
            ->join('events', 'events.id', '=', 'attendance.event_id')
            ->whereBetween('attendance.checked_in_at', [$from, $to])
            ->when($houseId, fn ($q) => $q->where('attendance.house_id', $houseId))
            ->when($eventId, fn ($q) => $q->where('attendance.event_id', $eventId))
            ->when($method, fn ($q) => $q->where('attendance.method', $method))
            ->select(
                'attendance.event_id',
                'events.title',
                'events.starts_at',
                'events.status',
                DB::raw('COUNT(*) as records'),
                DB::raw('COUNT(DISTINCT attendance.student_id) as distinct_students'),
            )
            ->groupBy('attendance.event_id', 'events.title', 'events.starts_at', 'events.status')
            ->orderByDesc('events.starts_at')
            ->get();

        $houseRows = DB::table('attendance')
            ->join('houses', 'houses.id', '=', 'attendance.house_id')
            ->whereBetween('attendance.checked_in_at', [$from, $to])
            ->when($houseId, fn ($q) => $q->where('attendance.house_id', $houseId))
            ->when($eventId, fn ($q) => $q->where('attendance.event_id', $eventId))
            ->when($method, fn ($q) => $q->where('attendance.method', $method))
            ->select('attendance.house_id', 'houses.name', DB::raw('COUNT(*) as records'))
            ->groupBy('attendance.house_id', 'houses.name')
            ->orderBy('houses.name')
            ->get()
            ->map(fn ($row) => [
                'house_id' => (int) $row->house_id,
                'name' => $row->name,
                'records' => (int) $row->records,
            ])
            ->all();

        $events = $rows->map(function ($row) use ($houseId, $from, $to) {
            $perHouse = DB::table('attendance')
                ->join('houses', 'houses.id', '=', 'attendance.house_id')
                ->where('attendance.event_id', $row->event_id)
                ->whereBetween('attendance.checked_in_at', [$from, $to])
                ->when($houseId, fn ($q) => $q->where('attendance.house_id', $houseId))
                ->select('attendance.house_id', 'houses.name', DB::raw('COUNT(*) as present'))
                ->groupBy('attendance.house_id', 'houses.name', 'houses.id')
                ->orderBy('houses.name')
                ->get();

            $houses = $perHouse->map(function ($h) use ($row) {
                $expected = $this->membersOfHouseAt((int) $h->house_id, Carbon::parse($row->starts_at));

                return [
                    'house_id' => (int) $h->house_id,
                    'name' => $h->name,
                    'present' => (int) $h->present,
                    'expected_members' => $expected,
                    'attendance_rate_pct' => $expected > 0
                        ? round(((int) $h->present / $expected) * 100, 1)
                        : null,
                ];
            })->all();

            return [
                'event_id' => (int) $row->event_id,
                'title' => $row->title,
                'starts_at' => $row->starts_at,
                'status' => $row->status,
                'records' => (int) $row->records,
                'distinct_students' => (int) $row->distinct_students,
                'houses' => $houses,
            ];
        })->all();

        return [
            'summary' => [
                'events' => count($events),
                'records' => array_sum(array_column($events, 'records')),
            ],
            'per_house' => $houseRows,
            'events' => $events,
        ];
    }

    /** Students whose active assignment covered $houseId at $instant. */
    private function membersOfHouseAt(int $houseId, Carbon $instant): int
    {
        return DB::table('house_assignments')
            ->join('students', 'students.id', '=', 'house_assignments.student_id')
            ->where('house_assignments.house_id', $houseId)
            ->where('students.is_active', true)
            ->where('house_assignments.assigned_at', '<=', $instant)
            ->where(function ($q) use ($instant) {
                $q->whereNull('house_assignments.ended_at')
                    ->orWhere('house_assignments.ended_at', '>', $instant);
            })
            ->count();
    }
}
