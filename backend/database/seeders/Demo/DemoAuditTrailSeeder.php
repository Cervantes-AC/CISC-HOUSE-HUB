<?php

namespace Database\Seeders\Demo;

use App\Enums\AccountStatus;
use App\Enums\AttendanceMethod;
use App\Enums\EventStatus;
use App\Enums\UserRole;
use Database\Seeders\Demo\DemoContext as C;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * The audit trail behind the demo data (Module 10).
 *
 * audit_logs is append-only — a database trigger rejects UPDATE and DELETE —
 * so this seeder cannot "re-seed" a family of entries the way the others can.
 * Instead every row is keyed on (action, entity_type, entity_id) and skipped
 * when that triple is already on file: a second run adds nothing, and a
 * partially seeded trail is topped up rather than doubled.
 *
 * Entries are derived from the state the other demo seeders left behind, which
 * is what keeps them honest: `new_values` always matches the row as it stands
 * now, `old_values` only ever holds a value the app could really have replaced,
 * and each entry is stamped with the moment the change it describes happened.
 * Actor, IP and platform follow AuditLogger's shape so the trail page renders
 * them like any real entry.
 *
 * One deliberate exception: two manual attendance records are removed here
 * after being logged as attendance.delete, so the trail can show a correction
 * that actually took effect. Their accepted-attempt rows stay, exactly as
 * AttendanceService::remove() leaves them. Because re-seeding attendance hands
 * out new ids, that correction is applied only while the trail explains no
 * removal at all — otherwise every run would delete two more records off a
 * dataset it is meant to leave intact.
 */
class DemoAuditTrailSeeder extends Seeder
{
    private const PLATFORMS = ['web', 'android', 'ios'];

    private const DELETE_REASONS = [
        'Recorded against the wrong section; the member was at the other fixture',
        'Duplicate write-up from the paper roster, removed on council review',
    ];

    public function run(): void
    {
        $houseIds = C::houseIds();
        $adminId = C::adminId();

        if ($houseIds === [] || $adminId === null) {
            $this->command?->error('DemoAuditTrailSeeder needs the houses and an admin (run DemoPeopleSeeder first).');

            return;
        }

        $events = DB::table('events')->whereIn('title', DemoEventsSeeder::demoTitles())->get();

        if ($events->isEmpty()) {
            $this->command?->error('DemoAuditTrailSeeder needs the demo calendar (run DemoEventsSeeder first).');

            return;
        }

        $rows = [];
        $rows = array_merge($rows, $this->houseRows($adminId));
        $rows = array_merge($rows, $this->eventRows($events, $adminId));
        $rows = array_merge($rows, $this->pointRuleRows($adminId));
        $rows = array_merge($rows, $this->awardRows());
        $rows = array_merge($rows, $this->announcementRows());
        $rows = array_merge($rows, $this->assignmentRows());
        $rows = array_merge($rows, $this->studentRows($adminId));
        $rows = array_merge($rows, $this->userRows($adminId));

        $corrections = $this->attendanceCorrections();
        $rows = array_merge($rows, $this->attendanceRows(), $corrections['rows']);

        $written = $this->insertFresh($rows);

        $this->command?->info(sprintf(
            '  DemoAuditTrailSeeder: %d audit entries (%d already on file, %d attendance records corrected).',
            $written,
            count($rows) - $written,
            count($corrections['deleted'])
        ));
    }

    // -----------------------------------------------------------------------
    // Families of entries.
    // -----------------------------------------------------------------------

    /** @return list<array<string, mixed>> */
    private function houseRows(int $adminId): array
    {
        $rows = [];

        foreach (DB::table('houses')->orderBy('id')->get() as $house) {
            $rows[] = $this->row(
                $adminId, 'house.create', 'house', (int) $house->id, null,
                ['name' => $house->name, 'color_hex' => $house->color_hex],
                Carbon::parse($house->created_at),
                "audit.house.create|{$house->id}"
            );

            if ($house->description !== null) {
                $rows[] = $this->row(
                    $adminId, 'house.update', 'house', (int) $house->id,
                    ['description' => null],
                    ['name' => $house->name, 'color_hex' => $house->color_hex, 'motto' => $house->motto, 'description' => $house->description],
                    Carbon::parse($house->updated_at),
                    "audit.house.update|{$house->id}"
                );
            }
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function eventRows($events, int $adminId): array
    {
        $rows = [];

        foreach ($events as $event) {
            $created = Carbon::parse($event->created_at);

            $rows[] = $this->row(
                $adminId, 'event.create', 'event', (int) $event->id, null,
                [
                    'title' => $event->title,
                    'status' => $event->status,
                    'starts_at' => $event->starts_at,
                    'venue_name' => $event->venue_name,
                ],
                $created,
                "audit.event.create|{$event->id}"
            );

            // Only an event that has actually reached its status transition
            // earns an entry: a scheduled fixture starts in the future, and a
            // cancelled one was called off before it ran — stamping either at
            // starts_at would log a change that has not happened yet.
            if (in_array($event->status, [EventStatus::Completed->value, EventStatus::Ongoing->value], true)) {
                $rows[] = $this->row(
                    $adminId, 'event.status', 'event', (int) $event->id,
                    ['status' => EventStatus::Scheduled->value],
                    ['status' => $event->status],
                    Carbon::parse($event->starts_at),
                    "audit.event.status|{$event->id}"
                );
            }
        }

        // One edit worth showing on the trail: a description filled in after the
        // event was first scheduled.
        $editable = $events->first(fn ($event): bool => $event->status !== EventStatus::Draft->value);

        if ($editable !== null) {
            $rows[] = $this->row(
                $adminId, 'event.update', 'event', (int) $editable->id,
                ['description' => null],
                ['description' => $editable->description],
                $this->inTime(Carbon::parse($editable->created_at)->addHours(9), "audit.event.update|{$editable->id}"),
                "audit.event.update|{$editable->id}"
            );
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function pointRuleRows(int $adminId): array
    {
        $rows = [];

        foreach (DB::table('point_rules')->orderBy('id')->get() as $rule) {
            $created = Carbon::parse($rule->created_at);
            $retired = ! $rule->is_active;

            // A retired rule was created active and switched later, otherwise the
            // trail would contradict itself.
            $snapshot = [
                'name' => $rule->name,
                'description' => $rule->description,
                'points' => (int) $rule->points,
                'is_active' => true,
            ];

            $rows[] = $this->row(
                $adminId, 'point_rule.create', 'point_rule', (int) $rule->id, null, $snapshot,
                $created,
                "audit.rule.create|{$rule->id}"
            );

            if ($retired) {
                $rows[] = $this->row(
                    $adminId, 'point_rule.update', 'point_rule', (int) $rule->id,
                    ['is_active' => true],
                    ['name' => $rule->name, 'description' => $rule->description, 'points' => (int) $rule->points, 'is_active' => false],
                    $this->inTime($created->copy()->addDays(C::intBetween("audit.rule.retire|{$rule->id}", 20, 80)), "audit.rule.retire|{$rule->id}"),
                    "audit.rule.retire|{$rule->id}"
                );
            }
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function awardRows(): array
    {
        $rows = [];

        $awards = DB::table('point_awards')
            ->whereIn('remarks', array_column(DemoEngagementSeeder::LEDGER, 'remarks'))
            ->orderBy('awarded_at')
            ->get();

        foreach ($awards as $award) {
            $rows[] = $this->row(
                (int) $award->awarded_by, 'point.award', 'point_award', (int) $award->id, null,
                [
                    'house_id' => (int) $award->house_id,
                    'event_id' => $award->event_id === null ? null : (int) $award->event_id,
                    'rule_id' => $award->rule_id === null ? null : (int) $award->rule_id,
                    'points' => (int) $award->points,
                    'remarks' => $award->remarks,
                ],
                Carbon::parse($award->awarded_at),
                "audit.award|{$award->id}"
            );

            if ($award->voided_at !== null) {
                $rows[] = $this->row(
                    (int) $award->voided_by, 'point.void', 'point_award', (int) $award->id,
                    ['voided_at' => null],
                    [
                        'voided_at' => Carbon::parse($award->voided_at)->toIso8601String(),
                        'voided_by' => (int) $award->voided_by,
                        'void_reason' => $award->void_reason,
                    ],
                    Carbon::parse($award->voided_at),
                    "audit.void|{$award->id}"
                );
            }
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function announcementRows(): array
    {
        $rows = [];

        $announcements = DB::table('announcements')
            ->whereIn('title', array_column(DemoEngagementSeeder::ANNOUNCEMENTS, 'title'))
            ->orderBy('created_at')
            ->get();

        $delivered = [];

        foreach (DB::table('notifications')
            ->whereNotNull('announcement_id')
            ->selectRaw('announcement_id, count(*) as total')
            ->groupBy('announcement_id')
            ->get() as $counts) {
            $delivered[(int) $counts->announcement_id] = (int) $counts->total;
        }

        foreach ($announcements as $announcement) {
            $created = Carbon::parse($announcement->created_at);

            $rows[] = $this->row(
                (int) $announcement->author_id, 'announcement.create', 'announcement', (int) $announcement->id, null,
                [
                    'title' => $announcement->title,
                    'house_id' => $announcement->house_id,
                    'is_pinned' => (bool) $announcement->is_pinned,
                    'published_at' => null,
                    'expires_at' => $announcement->expires_at,
                ],
                $created,
                "audit.ann.create|{$announcement->id}"
            );

            if ($announcement->published_at === null) {
                continue;
            }

            $published = Carbon::parse($announcement->published_at);

            $rows[] = $this->row(
                (int) $announcement->author_id, 'announcement.publish', 'announcement', (int) $announcement->id, null,
                [
                    'title' => $announcement->title,
                    'house_id' => $announcement->house_id,
                    'is_pinned' => (bool) $announcement->is_pinned,
                    'published_at' => $published->toIso8601String(),
                    'expires_at' => $announcement->expires_at,
                    'notifications_delivered' => (int) ($delivered[$announcement->id] ?? 0),
                ],
                $published,
                "audit.ann.publish|{$announcement->id}"
            );

            if ($announcement->is_pinned) {
                $rows[] = $this->row(
                    (int) $announcement->author_id, 'announcement.update', 'announcement', (int) $announcement->id,
                    ['is_pinned' => false],
                    ['title' => $announcement->title, 'house_id' => $announcement->house_id, 'is_pinned' => true, 'published_at' => $published->toIso8601String(), 'expires_at' => $announcement->expires_at],
                    $this->inTime($published->copy()->addMinutes(12), "audit.ann.pin|{$announcement->id}"),
                    "audit.ann.pin|{$announcement->id}"
                );
            }

            // An expiry that has already passed reads as an archived notice.
            if ($announcement->expires_at !== null && Carbon::parse($announcement->expires_at)->lessThan(now())) {
                $rows[] = $this->row(
                    (int) $announcement->author_id, 'announcement.archive', 'announcement', (int) $announcement->id,
                    ['expires_at' => null],
                    ['title' => $announcement->title, 'house_id' => $announcement->house_id, 'is_pinned' => (bool) $announcement->is_pinned, 'published_at' => $published->toIso8601String(), 'expires_at' => Carbon::parse($announcement->expires_at)->toIso8601String()],
                    Carbon::parse($announcement->expires_at),
                    "audit.ann.archive|{$announcement->id}"
                );
            }
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function assignmentRows(): array
    {
        $rows = [];

        $placed = DB::table('house_assignments')
            ->whereNull('ended_at')
            ->whereNotIn('reason', DemoPeopleSeeder::TRANSFER_REASONS)
            ->orderBy('assigned_at')
            ->limit(10)
            ->get();

        foreach ($placed as $assignment) {
            $rows[] = $this->row(
                (int) $assignment->assigned_by, 'house.assign', 'house_assignment', (int) $assignment->id, null,
                [
                    'student_id' => (int) $assignment->student_id,
                    'house_id' => (int) $assignment->house_id,
                    'reason' => $assignment->reason,
                ],
                Carbon::parse($assignment->assigned_at),
                "audit.assign|{$assignment->id}"
            );
        }

        // A transfer is two rows: the closed membership and the open one that
        // replaced it. The entry pairs them the way HouseAssignmentService does.
        $moved = DB::table('house_assignments')
            ->whereIn('reason', DemoPeopleSeeder::TRANSFER_REASONS)
            ->whereNotNull('ended_at')
            ->orderBy('ended_at')
            ->limit(4)
            ->get();

        if ($moved->isEmpty()) {
            return $rows;
        }

        $current = DB::table('house_assignments')
            ->whereIn('student_id', $moved->pluck('student_id')->all())
            ->whereNull('ended_at')
            ->pluck('house_id', 'student_id')
            ->all();

        foreach ($moved as $assignment) {
            $to = $current[$assignment->student_id] ?? null;

            if ($to === null) {
                continue;
            }

            $rows[] = $this->row(
                (int) $assignment->assigned_by, 'house.transfer', 'house_assignment', (int) $assignment->id,
                ['house_id' => (int) $assignment->house_id, 'ended_at' => null],
                ['house_id' => (int) $to, 'ended_at' => Carbon::parse($assignment->ended_at)->toIso8601String(), 'reason' => $assignment->reason],
                Carbon::parse($assignment->ended_at),
                "audit.transfer|{$assignment->id}"
            );
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function studentRows(int $adminId): array
    {
        $rows = [];

        $students = DB::table('students')->orderBy('student_number')->limit(10)->get();

        foreach ($students as $student) {
            $rows[] = $this->row(
                $adminId, 'student.create', 'student', (int) $student->id, null,
                ['student_number' => $student->student_number, 'is_active' => true],
                Carbon::parse($student->created_at),
                "audit.student.create|{$student->id}"
            );
        }

        // Registration edits: the "new" side is what the record holds now.
        $edited = DB::table('students')->where('year_level', '>', 1)->orderBy('student_number', 'desc')->limit(3)->get();

        foreach ($edited as $student) {
            $rows[] = $this->row(
                $adminId, 'student.update', 'student', (int) $student->id,
                ['course' => $student->course, 'year_level' => (int) $student->year_level - 1],
                ['course' => $student->course, 'year_level' => (int) $student->year_level],
                Carbon::parse($student->created_at)->addDays(C::intBetween("audit.student.edit|{$student->id}", 2, 30)),
                "audit.student.update|{$student->id}"
            );
        }

        $linked = DB::table('students')->whereNotNull('user_id')->orderBy('student_number', 'desc')->limit(3)->get();

        foreach ($linked as $student) {
            $rows[] = $this->row(
                $adminId, 'student.record_linked', 'student', (int) $student->id, null,
                ['user_id' => (int) $student->user_id, 'student_number' => $student->student_number],
                Carbon::parse($student->created_at)->addHours(2),
                "audit.student.link|{$student->id}"
            );
        }

        $departed = DB::table('students')->whereNotNull('deactivated_at')->orderBy('deactivated_at')->limit(3)->get();

        foreach ($departed as $student) {
            $rows[] = $this->row(
                $adminId, 'student.deactivate', 'student', (int) $student->id,
                ['is_active' => true],
                ['is_active' => false],
                Carbon::parse($student->deactivated_at),
                "audit.student.deactivate|{$student->id}"
            );
        }

        return $rows;
    }

    /** @return list<array<string, mixed>> */
    private function userRows(int $adminId): array
    {
        $rows = [];

        $staff = DB::table('users')
            ->whereIn('role', [UserRole::HouseOfficer->value, UserRole::Faculty->value])
            ->orderBy('id')
            ->limit(4)
            ->get();

        foreach ($staff as $user) {
            $rows[] = $this->row(
                $adminId, 'user.create', 'user', (int) $user->id, null,
                ['email' => $user->email, 'role' => $user->role, 'account_status' => $user->account_status],
                Carbon::parse($user->created_at),
                "audit.user.create|{$user->id}"
            );
        }

        // A role correction: the officer who started out as a student account.
        if ($staff->isNotEmpty()) {
            $promoted = $staff->first();

            $rows[] = $this->row(
                $adminId, 'user.update', 'user', (int) $promoted->id,
                ['role' => UserRole::Student->value, 'officer_house_id' => null],
                ['role' => $promoted->role, 'is_active' => (bool) $promoted->is_active, 'officer_house_id' => $promoted->officer_house_id],
                $this->inTime(Carbon::parse($promoted->created_at)->addDays(3), "audit.user.update|{$promoted->id}"),
                "audit.user.update|{$promoted->id}"
            );
        }

        // Approved: active student accounts whose status never needed a reason.
        $approved = DB::table('users')
            ->where('role', UserRole::Student->value)
            ->where('account_status', AccountStatus::Active->value)
            ->whereNull('status_changed_by')
            ->orderBy('id', 'desc')
            ->limit(3)
            ->get();

        foreach ($approved as $user) {
            $rows[] = $this->row(
                $adminId, 'user.approved', 'user', (int) $user->id,
                ['account_status' => AccountStatus::Pending->value],
                ['account_status' => AccountStatus::Active->value, 'is_active' => true],
                $this->transitionMoment($user),
                "audit.user.approve|{$user->id}"
            );
        }

        $rows = array_merge($rows, $this->statusRows('user.rejected', [
            DemoEngagementSeeder::REJECTED_REASON => AccountStatus::Pending,
            DemoPeopleSeeder::GRADUATION_REASON => AccountStatus::Active,
            DemoPeopleSeeder::MEMBERSHIP_ENDED_REASON => AccountStatus::Active,
        ]));

        $rows = array_merge($rows, $this->statusRows('user.suspended', [
            DemoPeopleSeeder::SUSPENSION_REASON => AccountStatus::Active,
        ]));

        $rows = array_merge($rows, $this->statusRows('user.reactivated', [
            DemoEngagementSeeder::RESTORED_REASON => AccountStatus::Deactivated,
        ], AccountStatus::Active));

        $reset = DB::table('users')->where('is_active', true)->where('role', '!=', UserRole::Admin->value)
            ->orderBy('id', 'desc')->limit(2)->get();

        foreach ($reset as $user) {
            $rows[] = $this->row(
                (int) $user->id, 'user.password_reset_requested', 'user', (int) $user->id, null, null,
                $this->transitionMoment($user),
                "audit.user.reset|{$user->id}"
            );
        }

        return $rows;
    }

    /**
     * Status transitions the demo drove through User::markStatus(): the reason
     * column is what identifies them, so an account someone else changed by
     * hand is not accidentally explained with the wrong story.
     *
     * @param  array<string, AccountStatus>  $reasons  reason text => the status before the move
     * @return list<array<string, mixed>>
     */
    private function statusRows(string $action, array $reasons, ?AccountStatus $toStatus = null): array
    {
        $users = DB::table('users')->whereIn('status_reason', array_keys($reasons))->orderBy('id')->get();

        $rows = [];

        foreach ($users as $user) {
            $rows[] = $this->row(
                (int) ($user->status_changed_by ?? $user->id), $action, 'user', (int) $user->id,
                ['account_status' => $reasons[$user->status_reason]->value],
                [
                    'account_status' => ($toStatus ?? AccountStatus::tryFrom((string) $user->account_status) ?? $reasons[$user->status_reason])->value,
                    'is_active' => (bool) $user->is_active,
                    'reason' => $user->status_reason,
                ],
                $this->transitionMoment($user),
                "audit.{$action}|{$user->id}"
            );
        }

        return $rows;
    }

    /**
     * Accepted check-ins and write-ups, sampled. A whole-term trail of one
     * entry per scan would be 1,500 rows of the same shape; the trail page is
     * about showing what happened, so a slice of each method is enough.
     *
     * @return list<array<string, mixed>>
     */
    private function attendanceRows(): array
    {
        $rows = [];

        $scans = DB::table('attendance as a')
            ->join('students as s', 's.id', '=', 'a.student_id')
            ->where('a.method', AttendanceMethod::QrGeofence->value)
            ->whereNotNull('s.user_id')
            ->orderBy('a.checked_in_at')
            ->limit(12)
            ->get(['a.id', 'a.event_id', 'a.student_id', 'a.house_id', 'a.method', 'a.distance_m', 'a.checked_in_at', 's.user_id']);

        foreach ($scans as $scan) {
            $rows[] = $this->row(
                (int) $scan->user_id, 'attendance.checkin', 'attendance', (int) $scan->id, null,
                [
                    'event_id' => (int) $scan->event_id,
                    'student_id' => (int) $scan->student_id,
                    'house_id' => (int) $scan->house_id,
                    'method' => AttendanceMethod::QrGeofence->value,
                    'distance_m' => (float) $scan->distance_m,
                ],
                Carbon::parse($scan->checked_in_at),
                "audit.checkin|{$scan->id}"
            );
        }

        $written = DB::table('attendance as a')
            ->where('a.method', AttendanceMethod::Manual->value)
            ->whereNotNull('a.recorded_by')
            ->orderBy('a.checked_in_at', 'desc')
            ->limit(8)
            ->get(['a.id', 'a.event_id', 'a.student_id', 'a.house_id', 'a.recorded_by', 'a.manual_reason', 'a.checked_in_at']);

        foreach ($written as $record) {
            $rows[] = $this->row(
                (int) $record->recorded_by, 'attendance.manual', 'attendance', (int) $record->id, null,
                [
                    'event_id' => (int) $record->event_id,
                    'student_id' => (int) $record->student_id,
                    'house_id' => (int) $record->house_id,
                    'method' => AttendanceMethod::Manual->value,
                    'reason' => $record->manual_reason,
                ],
                Carbon::parse($record->checked_in_at),
                "audit.manual|{$record->id}"
            );
        }

        return $rows;
    }

    /**
     * Two manual write-ups corrected away — logged first, then removed, so the
     * trail shows a correction that is really reflected in the data.
     *
     * The victims are named by (event, student) rather than by attendance id:
     * re-seeding attendance recreates those rows with fresh ids, so an id-based
     * key would describe the same removal twice under two different numbers.
     * The correction is also a one-time effect: once the trail explains two
     * removals, a re-run leaves the attendance table alone rather than eating
     * two more records each time.
     *
     * @return array{rows: list<array<string, mixed>>, deleted: list<int>}
     */
    private function attendanceCorrections(): array
    {
        $alreadyCorrected = DB::table('audit_logs')
            ->where('action', 'attendance.delete')
            ->where('entity_type', 'attendance')
            ->exists();

        $victims = $alreadyCorrected
            ? collect()
            : DB::table('attendance as a')
                ->where('a.method', AttendanceMethod::Manual->value)
                ->whereNotNull('a.recorded_by')
                ->orderBy('a.checked_in_at', 'desc')
                ->limit(2)
                ->get(['a.id', 'a.event_id', 'a.student_id', 'a.house_id', 'a.method', 'a.recorded_by', 'a.checked_in_at']);

        $rows = [];
        $deleted = [];

        foreach ($victims->values() as $index => $record) {
            $pair = "{$record->event_id}|{$record->student_id}";
            $reason = C::pick("audit.correct.reason|{$pair}", self::DELETE_REASONS);

            // The correction follows the write-up by a day — except on an event
            // that is still running, where "a day later" has not happened yet.
            $at = $this->inTime(
                Carbon::parse($record->checked_in_at)->addDay()->addMinutes(30 * $index),
                "audit.correct|{$pair}"
            );

            $rows[] = $this->row(
                (int) $record->recorded_by, 'attendance.delete', 'attendance', (int) $record->id,
                [
                    'event_id' => (int) $record->event_id,
                    'student_id' => (int) $record->student_id,
                    'house_id' => (int) $record->house_id,
                    'method' => $record->method,
                ],
                ['reason' => $reason],
                $at,
                "audit.correct|{$pair}"
            );

            $deleted[] = (int) $record->id;
        }

        if ($deleted !== []) {
            DB::table('attendance')->whereIn('id', $deleted)->delete();
        }

        return ['rows' => $rows, 'deleted' => $deleted];
    }

    // -----------------------------------------------------------------------
    // Row shape and the append-only write.
    // -----------------------------------------------------------------------

    /**
     * One audit row in AuditLogger's shape. The JSONB columns are encoded here
     * because this seeder writes through the query builder, not the model.
     *
     * @return array<string, mixed>
     */
    private function row(
        int $actorId,
        string $action,
        string $entityType,
        ?int $entityId,
        ?array $old,
        ?array $new,
        Carbon $at,
        string $key,
    ): array {
        return [
            'actor_user_id' => $actorId,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'old_values' => $old === null ? null : json_encode($old, JSON_UNESCAPED_UNICODE),
            'new_values' => $new === null ? null : json_encode($new, JSON_UNESCAPED_UNICODE),
            'ip_address' => $this->ip($key),
            'client_platform' => C::pick($key.'|platform', self::PLATFORMS),
            'created_at' => $at,
        ];
    }

    /** A campus-network address, stable for the entry it describes. */
    private function ip(string $key): string
    {
        return '10.10.'
            .C::intBetween($key.'|octet3', 1, 240)
            .'.'.C::intBetween($key.'|octet4', 2, 250);
    }

    /** A moment that has already passed. */
    private function inTime(Carbon $at, string $key): Carbon
    {
        return $at->lessThan(now())
            ? $at
            : now()->subMinutes(C::intBetween($key.'|clamp', 5, 90));
    }

    /** When an account last visibly moved: its login, else its creation. */
    private function transitionMoment($user): Carbon
    {
        $stamp = $user->last_login_at ?? $user->updated_at ?? $user->created_at;

        return Carbon::parse($stamp);
    }

    /**
     * Append only what is not already on file, keyed on
     * (action, entity_type, entity_id) — the trail cannot be edited or pruned,
     * so skipping is the only way to stay idempotent.
     *
     * @return int rows written
     */
    private function insertFresh(array $rows): int
    {
        $onFile = DB::table('audit_logs')
            ->get(['action', 'entity_type', 'entity_id'])
            ->map(fn ($row): string => "{$row->action}|{$row->entity_type}|{$row->entity_id}")
            ->flip()
            ->all();

        $fresh = array_values(array_filter(
            $rows,
            fn (array $row): bool => ! isset($onFile["{$row['action']}|{$row['entity_type']}|{$row['entity_id']}"])
        ));

        foreach (array_chunk($fresh, 200) as $chunk) {
            DB::table('audit_logs')->insert($chunk);
        }

        return count($fresh);
    }
}
