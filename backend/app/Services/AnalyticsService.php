<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Administrator analytics: how the three houses are doing over a bounded
 * window. Read-only; every figure is computed from the source tables at
 * request time, so it cannot drift from the ledger.
 */
class AnalyticsService
{
    /** @return array<string, mixed> */
    public function overview(Carbon $from, Carbon $to): array
    {
        $members = DB::table('house_assignments')
            ->join('students', 'students.id', '=', 'house_assignments.student_id')
            ->join('houses', 'houses.id', '=', 'house_assignments.house_id')
            ->whereNull('house_assignments.ended_at')
            ->where('students.is_active', true)
            ->groupBy('houses.id', 'houses.name')
            ->select('houses.id as house_id', 'houses.name', DB::raw('COUNT(*) as members'))
            ->pluck('members', 'house_id');

        $checkins = DB::table('attendance')
            ->whereBetween('checked_in_at', [$from, $to])
            ->groupBy('house_id')
            ->select('house_id', DB::raw('COUNT(*) as n'), DB::raw('COUNT(DISTINCT student_id) as students'))
            ->get()->keyBy('house_id');

        $points = DB::table('point_awards')
            ->whereNull('voided_at')
            ->whereBetween('awarded_at', [$from, $to])
            ->groupBy('house_id')
            ->select('house_id', DB::raw('SUM(points) as total'))
            ->pluck('total', 'house_id');

        $houses = DB::table('houses')->orderBy('name')->get()->map(function ($h) use ($members, $checkins, $points) {
            $m = (int) ($members[$h->id] ?? 0);
            $c = (int) ($checkins[$h->id]->n ?? 0);
            $active = (int) ($checkins[$h->id]->students ?? 0);

            return [
                'house_id' => (int) $h->id,
                'name' => $h->name,
                'members' => $m,
                'check_ins' => $c,
                'active_members' => $active,
                'participation_pct' => $m > 0 ? round($active / $m * 100, 1) : null,
                'points' => (int) ($points[$h->id] ?? 0),
            ];
        })->all();

        $weekly = DB::table('attendance')
            ->whereBetween('checked_in_at', [$from, $to])
            ->groupBy(DB::raw("date_trunc('week', checked_in_at)"))
            ->orderBy(DB::raw("date_trunc('week', checked_in_at)"))
            ->select(DB::raw("to_char(date_trunc('week', checked_in_at), 'YYYY-MM-DD') as week"), DB::raw('COUNT(*) as check_ins'))
            ->get()
            ->map(fn ($r) => ['week' => $r->week, 'check_ins' => (int) $r->check_ins])
            ->all();

        $topEvents = DB::table('attendance')
            ->join('events', 'events.id', '=', 'attendance.event_id')
            ->whereBetween('attendance.checked_in_at', [$from, $to])
            ->groupBy('events.id', 'events.title')
            ->orderByDesc(DB::raw('COUNT(*)'))
            ->limit(5)
            ->select('events.id as event_id', 'events.title', DB::raw('COUNT(*) as check_ins'))
            ->get()
            ->map(fn ($r) => ['event_id' => (int) $r->event_id, 'title' => $r->title, 'check_ins' => (int) $r->check_ins])
            ->all();

        $methods = DB::table('attendance')
            ->whereBetween('checked_in_at', [$from, $to])
            ->groupBy('method')
            ->select('method', DB::raw('COUNT(*) as n'))
            ->pluck('n', 'method')
            ->map(fn ($n) => (int) $n)
            ->all();

        $rejections = DB::table('attendance_attempts')
            ->where('result', 'rejected')
            ->whereBetween('created_at', [$from, $to])
            ->groupBy('reject_reason')
            ->orderByDesc(DB::raw('COUNT(*)'))
            ->select('reject_reason', DB::raw('COUNT(*) as n'))
            ->get()
            ->map(fn ($r) => ['reason' => (string) $r->reject_reason, 'count' => (int) $r->n])
            ->all();

        $attempts = DB::table('attendance_attempts')->whereBetween('created_at', [$from, $to])->count();

        return [
            'range' => ['from' => $from->toIso8601String(), 'to' => $to->toIso8601String()],
            'totals' => [
                'members' => (int) $members->sum(),
                'events' => DB::table('events')->whereBetween('starts_at', [$from, $to])->count(),
                'check_ins' => array_sum(array_column($houses, 'check_ins')),
                'points' => array_sum(array_column($houses, 'points')),
                'check_in_attempts' => $attempts,
                'rejected_attempts' => array_sum(array_column($rejections, 'count')),
            ],
            'houses' => $houses,
            'weekly_check_ins' => $weekly,
            'top_events' => $topEvents,
            'methods' => $methods,
            'rejections' => $rejections,
        ];
    }
}
