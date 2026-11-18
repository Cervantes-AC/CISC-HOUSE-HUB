<?php

namespace App\Services;

use App\Enums\AttemptResult;
use App\Enums\AttendanceMethod;
use App\Enums\EventStatus;
use App\Enums\RejectReason;
use App\Models\Attendance;
use App\Models\AttendanceAttempt;
use App\Models\Event;
use App\Models\Student;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Attendance writes for Module 4. Two entry points share the same rules:
 *
 *  - recordManual(): an officer/admin records a manual check-in; the student's
 *    house is derived server-side and a reason is mandatory
 *    (constraints.md §4.4).
 *  - verify(): the server-validated QR + geofence check-in. Every attempt —
 *    accepted or rejected — is traceable in attendance_attempts (AC-4); the
 *    accepted attendance row, its attempt, and its audit entry are written
 *    atomically in one DB::transaction (coding-standards §3.2.3, §7), so a
 *    rejected or failed check-in never leaves partial state.
 *
 * Rejected attempts are written immediately (outside the transaction) so the
 * T5 evaluation data survives even when no attendance row is created.
 */
class AttendanceService
{
    /** PostgreSQL unique-violation SQLSTATE (duplicate attendance race). */
    private const SQLSTATE_UNIQUE = '23505';

    public function __construct(
        private readonly AuditLogger $audit,
        private readonly QrTokenService $qr,
    ) {}

    /**
     * Manual attendance recorded by an authorized officer/admin.
     *
     * @throws ConflictHttpException when the student already has attendance
     */
    public function recordManual(
        Event $event,
        Student $student,
        User $actor,
        string $reason,
        ?string $ip = null,
        ?string $platform = null,
    ): Attendance {
        return DB::transaction(function () use ($event, $student, $actor, $reason, $ip, $platform) {
            if ($event->attendance()->where('student_id', $student->id)->exists()) {
                throw new ConflictHttpException('This student already has attendance for the event.');
            }

            $houseId = $this->activeHouseId($student);

            $attendance = Attendance::create([
                'event_id' => $event->id,
                'student_id' => $student->id,
                'house_id' => $houseId,
                'method' => AttendanceMethod::Manual->value,
                'checked_in_at' => now(),
                'recorded_by' => $actor->id,
                'manual_reason' => $reason,
            ]);

            $this->audit->record(
                actor: $actor,
                action: 'attendance.manual',
                entityType: 'attendance',
                entityId: (int) $attendance->id,
                new: [
                    'event_id' => (int) $event->id,
                    'student_id' => (int) $student->id,
                    'house_id' => $houseId,
                    'method' => 'manual',
                    'reason' => $reason,
                ],
                ip: $ip,
                platform: $platform,
            );

            return $attendance;
        });
    }

    /**
     * Validate a QR check-in submission entirely server-side: window/status,
     * eligibility, token freshness, geofence distance and GPS accuracy. On
     * rejection the reason is traceable in attendance_attempts; on success
     * attendance + attempt + audit commit atomically.
     *
     * @throws AccessDeniedHttpException when the actor has no student profile
     */
    public function verify(
        Event $event,
        User $actor,
        string $token,
        ?float $latitude,
        ?float $longitude,
        ?float $gpsAccuracy,
        ?string $ip = null,
        ?string $platform = null,
    ): Attendance {
        $started = microtime(true);

        $student = Student::query()->where('user_id', $actor->id)->first();

        if ($student === null) {
            throw new AccessDeniedHttpException('This account is not linked to a student record.');
        }

        $now = CarbonImmutable::now();

        // 1. Event must be live and inside the check-in window.
        if (! in_array($event->status, [EventStatus::Scheduled, EventStatus::Ongoing], true)
            || $now->lt($event->checkinOpensAt())
            || $now->gt($event->checkinClosesAt())) {
            $this->reject($event, $student, $actor, RejectReason::EventNotOpen, null, null, null, $platform, $started);
        }

        // 2. The student must currently belong to a participating house.
        $houseId = $student->activeAssignment()->first()?->house_id;

        if ($houseId === null) {
            $this->reject($event, $student, $actor, RejectReason::NoHouseAssigned, null, null, null, $platform, $started);
        }

        if (! $event->houses()->where('house_id', $houseId)->exists()) {
            $this->reject($event, $student, $actor, RejectReason::HouseNotAllowed, null, null, null, $platform, $started);
        }

        // 3. One attendance per student per event (constraints.md §4.3).
        if ($event->attendance()->where('student_id', $student->id)->exists()) {
            $this->reject($event, $student, $actor, RejectReason::Duplicate, null, null, null, $platform, $started);
        }

        // 4. Rotating token freshness (expired vs invalid vs malformed).
        $match = $this->qr->match($event, $token);

        if ($match['state'] === 'invalid') {
            $this->reject($event, $student, $actor, RejectReason::InvalidQr, null, $gpsAccuracy, null, $platform, $started);
        }

        if ($match['state'] === 'expired') {
            $this->reject($event, $student, $actor, RejectReason::ExpiredQr, $match['ref'], $gpsAccuracy, null, $platform, $started);
        }

        // 5. Single use: this window token was already redeemed by this student.
        if ($event->attempts()->where('student_id', $student->id)
            ->where('qr_token_ref', $match['ref'])
            ->where('result', AttemptResult::Accepted->value)
            ->exists()) {
            $this->reject($event, $student, $actor, RejectReason::Duplicate, $match['ref'], $gpsAccuracy, null, $platform, $started);
        }

        // 6. Geofence + GPS accuracy. Only the derived values are stored.
        if (! $event->hasGeofence() || $latitude === null || $longitude === null) {
            $this->reject($event, $student, $actor, RejectReason::NoLocation, $match['ref'], $gpsAccuracy, null, $platform, $started);
        }

        if ($gpsAccuracy === null || $gpsAccuracy > $event->max_gps_accuracy_m) {
            $this->reject($event, $student, $actor, RejectReason::PoorGpsAccuracy, $match['ref'], $gpsAccuracy, null, $platform, $started);
        }

        $distance = $this->qr->distanceMeters(
            (float) $event->venue_latitude,
            (float) $event->venue_longitude,
            $latitude,
            $longitude,
        );

        if ($distance > $event->geofence_radius_m) {
            $this->reject($event, $student, $actor, RejectReason::OutsideGeofence, $match['ref'], $gpsAccuracy, $distance, $platform, $started);
        }

        // 7. Accept: attendance + attempt + audit commit or roll back together.
        try {
            return DB::transaction(function () use ($event, $student, $actor, $houseId, $distance, $gpsAccuracy, $match, $ip, $platform, $started) {
                $attendance = Attendance::create([
                    'event_id' => $event->id,
                    'student_id' => $student->id,
                    'house_id' => $houseId,
                    'method' => AttendanceMethod::QrGeofence->value,
                    'checked_in_at' => now(),
                    'distance_m' => round($distance, 1),
                    'gps_accuracy_m' => $gpsAccuracy,
                ]);

                $this->attempt(
                    $event,
                    $student,
                    $actor,
                    AttemptResult::Accepted,
                    null,
                    $match['ref'],
                    $distance,
                    $gpsAccuracy,
                    $platform,
                    $started,
                );

                // Mandatory-path audit: a failed insert rolls the check-in back.
                $this->audit->record(
                    actor: $actor,
                    action: 'attendance.checkin',
                    entityType: 'attendance',
                    entityId: (int) $attendance->id,
                    new: [
                        'event_id' => (int) $event->id,
                        'student_id' => (int) $student->id,
                        'house_id' => $houseId,
                        'method' => 'qr_geofence',
                        'distance_m' => round($distance, 1),
                    ],
                    ip: $ip,
                    platform: $platform,
                );

                return $attendance;
            });
        } catch (QueryException $e) {
            // Concurrent duplicate check-in slipped past the pre-check; the
            // DB unique constraint is the final word.
            if (($e->errorInfo[1] ?? null) === self::SQLSTATE_UNIQUE) {
                throw new ConflictHttpException('This student already has attendance for the event.');
            }

            throw $e;
        }
    }

    /**
     * Correction: remove an attendance record. The audit entry is written in
     * the same transaction so every correction stays traceable (§7).
     */
    public function remove(
        Attendance $attendance,
        User $actor,
        string $reason,
        ?string $ip = null,
        ?string $platform = null,
    ): void {
        DB::transaction(function () use ($attendance, $actor, $reason, $ip, $platform) {
            $old = [
                'event_id' => (int) $attendance->event_id,
                'student_id' => (int) $attendance->student_id,
                'house_id' => (int) $attendance->house_id,
                'method' => $attendance->method->value,
            ];

            $this->audit->record(
                actor: $actor,
                action: 'attendance.delete',
                entityType: 'attendance',
                entityId: (int) $attendance->id,
                old: $old,
                new: ['reason' => $reason],
                ip: $ip,
                platform: $platform,
            );

            $attendance->delete();
        });
    }

    /** The student's current house; required for every attendance row. */
    private function activeHouseId(Student $student): int
    {
        $houseId = $student->activeAssignment()->first()?->house_id;

        if ($houseId === null) {
            throw new HttpException(422, 'The student has no active house assignment.');
        }

        return (int) $houseId;
    }

    /** Log a rejection (outside any transaction) and abort the check-in. */
    private function reject(
        Event $event,
        Student $student,
        User $actor,
        RejectReason $reason,
        ?string $tokenRef,
        ?float $gpsAccuracy,
        ?float $distance,
        ?string $platform,
        float $started,
    ): never {
        $this->attempt($event, $student, $actor, AttemptResult::Rejected, $reason, $tokenRef, $distance, $gpsAccuracy, $platform, $started);

        $status = $reason === RejectReason::Duplicate ? 409 : 422;

        throw new HttpException($status, "Check-in rejected: {$reason->value}");
    }

    private function attempt(
        Event $event,
        Student $student,
        User $actor,
        AttemptResult $result,
        ?RejectReason $reason,
        ?string $tokenRef,
        ?float $distance,
        ?float $gpsAccuracy,
        ?string $platform,
        float $started,
    ): AttendanceAttempt {
        return AttendanceAttempt::create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'user_id' => $actor->id,
            'qr_token_ref' => $tokenRef,
            'result' => $result->value,
            'reject_reason' => $reason?->value,
            'distance_m' => $distance === null ? null : round($distance, 1),
            'gps_accuracy_m' => $gpsAccuracy,
            'response_ms' => max(0, (int) round((microtime(true) - $started) * 1000)),
            'client_platform' => $platform,
        ]);
    }
}
