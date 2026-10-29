<?php

namespace Database\Seeders\Demo;

use App\Enums\AttemptResult;
use App\Enums\AttendanceMethod;
use App\Enums\EventStatus;
use Database\Seeders\Demo\DemoContext as C;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Check-in history for the demo calendar: the accepted attendance records and
 * the attempt log that explains them (constraints.md AC-4, the T4/T5 data).
 *
 * Field values follow AttendanceService::verify() rather than an abstract idea
 * of "an attempt", so the screens that read them stay honest: a rejection only
 * carries what the service knew at that moment (outside_geofence stores a
 * distance, poor_gps_accuracy an accuracy figure, no_house_assigned neither),
 * a redeemed window is traced as "w{window}", and a manual check-in produces
 * attendance but never an attempt.
 *
 * Every RejectReason value occurs at least once, which is what makes the
 * rejection breakdown on the attendance report worth looking at.
 */
class DemoAttendanceSeeder extends Seeder
{
    private const PLATFORMS = ['web', 'android', 'ios'];

    private const MANUAL_REASONS = [
        'Phone battery dead at the venue; identity verified against the printed roster',
        'Scanner unavailable — officer recorded the section after roll call',
        'Device reported no fix; location confirmed in person by the adviser',
        'Late arrival checked in at the registration desk after the QR closed',
        'Assisting with equipment load-in; attendance attested by the house officer',
    ];

    /** Rejected attempts per event, scaled by the number of invited houses. */
    private const REJECTION_MIX = [
        'outside_geofence' => 5,
        'poor_gps_accuracy' => 3,
        'expired_qr' => 3,
        'invalid_qr' => 3,
        'no_location' => 2,
        'duplicate' => 2,
        'no_house_assigned' => 2,
        'event_not_open' => 1,
        'house_not_allowed' => 1,
    ];

    public function run(): void
    {
        $houseIds = C::houseIds();

        if ($houseIds === []) {
            $this->command?->error('DemoAttendanceSeeder needs the houses reference data (HouseSeeder).');

            return;
        }

        $events = DB::table('events')
            ->whereIn('title', DemoEventsSeeder::demoTitles())
            ->whereIn('status', [EventStatus::Completed->value, EventStatus::Ongoing->value])
            ->orderBy('starts_at')
            ->get();

        if ($events->isEmpty()) {
            $this->command?->error('DemoAttendanceSeeder needs the demo calendar (run DemoEventsSeeder first).');

            return;
        }

        $adminId = (int) C::adminId();
        $reserved = array_flip(C::reservedStudentIds($houseIds));
        $members = $this->membersByHouse();
        $unassigned = $this->unassignedStudents();
        $officers = $this->officersByHouse($houseIds, $adminId);

        $attendance = [];
        $attempts = [];

        foreach ($events as $event) {
            [$eventAttendance, $eventAttempts] = $this->seedEvent($event, $members, $unassigned, $reserved, $officers, $adminId);

            $attendance = array_merge($attendance, $eventAttendance);
            $attempts = array_merge($attempts, $eventAttempts);
        }

        // The demo calendar is recreated rather than appended to: attendance is
        // unique per (event, student), so a second run would otherwise collide
        // with its own first run. Only these events are touched.
        $eventIds = $events->pluck('id')->all();
        DB::table('attendance_attempts')->whereIn('event_id', $eventIds)->delete();
        DB::table('attendance')->whereIn('event_id', $eventIds)->delete();

        foreach (array_chunk($attendance, 400) as $chunk) {
            DB::table('attendance')->insert($chunk);
        }

        foreach (array_chunk($attempts, 400) as $chunk) {
            DB::table('attendance_attempts')->insert($chunk);
        }

        $rejected = count(array_filter(
            $attempts,
            fn (array $row): bool => $row['result'] === AttemptResult::Rejected->value
        ));

        $this->command?->info(sprintf(
            '  DemoAttendanceSeeder: %d attendance records, %d attempts (%d rejected).',
            count($attendance),
            count($attempts),
            $rejected
        ));
    }

    /**
     * Attendance and attempts for one finished (or live) event. $event is the
     * events row read straight from the database.
     *
     * @return array{0: list<array<string, mixed>>, 1: list<array<string, mixed>>}
     */
    private function seedEvent($event, array $members, array $unassigned, array $reserved, array $officers, int $adminId): array
    {
        $title = (string) $event->title;
        $rotation = max(10, (int) $event->qr_rotation_secs);
        $live = $event->status === EventStatus::Ongoing->value;
        $radius = $event->geofence_radius_m === null ? null : (int) $event->geofence_radius_m;
        $maxAccuracy = (int) $event->max_gps_accuracy_m;

        $opensTs = Carbon::parse($event->checkin_opens_at ?? $event->starts_at)->timestamp;
        $closesTs = Carbon::parse($event->checkin_closes_at ?? $event->ends_at)->timestamp;

        // A live event can only have been scanned before this instant, and the
        // last minutes of its window belong to whoever is testing the QR, so its
        // turnout is deliberately thin.
        $ceilingTs = $live ? min($closesTs, now()->timestamp - 120) : $closesTs;
        $ceilingTs = max($opensTs, $ceilingTs);

        $invited = array_map('intval', DB::table('event_houses')->where('event_id', $event->id)->pluck('house_id')->all());

        $turnout = $live
            ? C::intBetween("att.live|{$title}", 8, 16)
            : C::intBetween("att.rate|{$title}", 45, 70);

        $attendance = [];
        $attempts = [];
        $checkedIn = [];

        foreach ($invited as $houseId) {
            $houseTurnout = max(5, $turnout + C::intBetween("att.house|{$title}|{$houseId}", -8, 8));
            $recordedBy = $officers[$houseId] ?? $adminId;

            foreach ($members[$houseId] ?? [] as $member) {
                if (isset($reserved[$member->id]) || ! C::chance("att|{$title}|{$member->student_number}", $houseTurnout)) {
                    continue;
                }

                $checkedAt = C::intBetween("att.at|{$title}|{$member->student_number}", $opensTs, $ceilingTs);
                $moment = Carbon::createFromTimestamp($checkedAt);

                // A geofenced event is mostly QR; ~12% of its turnout had to be
                // written up by an officer. Without a geofence everything is
                // manual, because a QR scan would fail with no_location.
                $manual = $radius === null || C::chance("att.manual|{$title}|{$member->student_number}", 12);

                $attendance[] = $record = $manual
                    ? [
                        'event_id' => $event->id,
                        'student_id' => $member->id,
                        'house_id' => $houseId,
                        'method' => AttendanceMethod::Manual->value,
                        'checked_in_at' => $moment,
                        'distance_m' => null,
                        'gps_accuracy_m' => null,
                        'recorded_by' => $recordedBy,
                        'manual_reason' => C::pick("att.why|{$title}|{$member->student_number}", self::MANUAL_REASONS),
                        'created_at' => $moment,
                    ]
                    : [
                        'event_id' => $event->id,
                        'student_id' => $member->id,
                        'house_id' => $houseId,
                        'method' => AttendanceMethod::QrGeofence->value,
                        'checked_in_at' => $moment,
                        'distance_m' => round(C::floatBetween("att.dist|{$title}|{$member->student_number}", 2, $radius * 0.9), 1),
                        'gps_accuracy_m' => $this->gpsAccuracy("att.gps|{$title}|{$member->student_number}", $maxAccuracy),
                        'recorded_by' => null,
                        'manual_reason' => null,
                        'created_at' => $moment,
                    ];

                if ($manual) {
                    continue;
                }

                $ref = 'w'.intdiv($checkedAt, $rotation);

                $attempts[] = [
                    'event_id' => $event->id,
                    'student_id' => $member->id,
                    'user_id' => $member->user_id,
                    'qr_token_ref' => $ref,
                    'result' => AttemptResult::Accepted->value,
                    'reject_reason' => null,
                    'distance_m' => $record['distance_m'],
                    'gps_accuracy_m' => $record['gps_accuracy_m'],
                    'response_ms' => C::intBetween("att.ms|{$title}|{$member->student_number}", 30, 900),
                    'client_platform' => C::pick("att.platform|{$title}|{$member->student_number}", self::PLATFORMS),
                    'created_at' => $moment,
                ];

                $checkedIn[] = $member;
            }
        }

        $rejects = $this->rejections($event, $invited, $members, $unassigned, $reserved, $checkedIn, $radius, $maxAccuracy, $rotation, $opensTs, $ceilingTs, $live);

        return [$attendance, array_merge($attempts, $rejects)];
    }

    /**
     * The rejection tail. Each reason draws from the pool that could actually
     * have produced it: duplicate needs someone already checked in,
     * house_not_allowed needs a member of a house that was not invited, and
     * no_house_assigned needs a member nobody has placed yet.
     *
     * @return list<array<string, mixed>>
     */
    private function rejections(
        $event,
        array $invited,
        array $members,
        array $unassigned,
        array $reserved,
        array $checkedIn,
        ?int $radius,
        int $maxAccuracy,
        int $rotation,
        int $opensTs,
        int $ceilingTs,
        bool $live,
    ): array {
        $title = (string) $event->title;

        $attendees = [];
        $outsiders = [];

        foreach ($members as $houseId => $list) {
            foreach ($list as $member) {
                if (isset($reserved[$member->id])) {
                    continue;
                }

                if (in_array((int) $houseId, $invited, true)) {
                    $attendees[] = $member;
                } else {
                    $outsiders[] = $member;
                }
            }
        }

        $rows = [];
        $scale = max(1, count($invited));

        foreach (self::REJECTION_MIX as $reason => $weight) {
            // Geofence-dependent reasons cannot happen on an event with no
            // venue coordinate, and "the window is closed" cannot happen on an
            // event whose window is open right now.
            if ($radius === null && in_array($reason, ['outside_geofence', 'poor_gps_accuracy', 'expired_qr', 'invalid_qr'], true)) {
                continue;
            }

            if ($reason === 'event_not_open' && $live) {
                continue;
            }

            $pool = match ($reason) {
                'duplicate' => $checkedIn,
                'no_house_assigned' => $unassigned,
                'house_not_allowed' => $outsiders,
                default => $attendees,
            };

            if ($pool === []) {
                continue;
            }

            $seen = [];

            for ($i = 0, $count = $weight * $scale; $i < $count; $i++) {
                $member = $pool[C::intBetween("att.pick|{$title}|{$reason}|{$i}", 0, count($pool) - 1)];

                if (isset($seen[$member->id])) {
                    continue;
                }

                $seen[$member->id] = true;

                $scannedAt = C::intBetween("att.reject.at|{$title}|{$reason}|{$i}", $opensTs, $ceilingTs);
                $ref = 'w'.intdiv($scannedAt, $rotation);

                $row = [
                    'event_id' => $event->id,
                    'student_id' => $member->id,
                    'user_id' => $member->user_id,
                    'qr_token_ref' => null,
                    'result' => AttemptResult::Rejected->value,
                    'reject_reason' => $reason,
                    'distance_m' => null,
                    'gps_accuracy_m' => null,
                    'response_ms' => C::intBetween("att.reject.ms|{$title}|{$reason}|{$i}", 20, 600),
                    'client_platform' => C::pick("att.reject.platform|{$title}|{$reason}|{$i}", self::PLATFORMS),
                    'created_at' => Carbon::createFromTimestamp($scannedAt),
                ];

                switch ($reason) {
                    // The window the scan was aimed at is known, the fix was not.
                    case 'invalid_qr':
                        $row['gps_accuracy_m'] = $this->gpsAccuracy("att.reject.gps|{$title}|{$i}", $maxAccuracy);
                        break;

                    case 'expired_qr':
                        // A token from an earlier rotation, still inside the
                        // service's five-window look-back.
                        $row['qr_token_ref'] = 'w'.(intdiv($scannedAt, $rotation) - C::intBetween("att.reject.late|{$title}|{$i}", 2, 4));
                        $row['gps_accuracy_m'] = $this->gpsAccuracy("att.reject.gps|{$title}|{$i}", $maxAccuracy);
                        break;

                    case 'poor_gps_accuracy':
                        $row['qr_token_ref'] = $ref;
                        $row['gps_accuracy_m'] = round(C::floatBetween("att.reject.gps.bad|{$title}|{$i}", $maxAccuracy + 1, $maxAccuracy + 90), 1);
                        break;

                    case 'outside_geofence':
                        $row['qr_token_ref'] = $ref;
                        $row['gps_accuracy_m'] = $this->gpsAccuracy("att.reject.gps|{$title}|{$i}", $maxAccuracy);
                        $row['distance_m'] = round(C::floatBetween("att.reject.dist.far|{$title}|{$i}", $radius * 1.05, $radius * 2.4), 1);
                        break;

                        // A good token, but the device refused to share a position.
                    case 'no_location':
                        $row['qr_token_ref'] = $ref;
                        break;

                        // Scanned before the door opened: nothing else is checked.
                    case 'event_not_open':
                        $row['created_at'] = Carbon::createFromTimestamp(
                            max(0, $opensTs - C::intBetween("att.reject.early|{$title}|{$i}", 60, 900))
                        );
                        break;

                        // duplicate / no_house_assigned / house_not_allowed are
                        // decided before any location is looked at, so their row
                        // keeps the nulls it was built with.
                    default:
                        break;
                }

                $rows[] = $row;
            }
        }

        return $rows;
    }

    /** A plausible fix quality that the event's threshold would accept. */
    private function gpsAccuracy(string $key, int $maxAccuracy): float
    {
        return round(C::floatBetween($key, 4, min(45.0, (float) $maxAccuracy - 1)), 1);
    }

    /**
     * Active, linked students grouped by the house they belong to right now —
     * the same reading the eligibility check in AttendanceService uses.
     *
     * @return array<int, list<object>>
     */
    private function membersByHouse(): array
    {
        $rows = DB::table('students')
            ->join('house_assignments as ha', 'ha.student_id', '=', 'students.id')
            ->whereNull('ha.ended_at')
            ->where('students.is_active', true)
            ->whereNotNull('students.user_id')
            ->orderBy('students.student_number')
            ->get(['students.id', 'students.student_number', 'students.user_id', 'ha.house_id']);

        $grouped = [];

        foreach ($rows as $row) {
            $grouped[(int) $row->house_id][] = (object) [
                'id' => (int) $row->id,
                'student_number' => $row->student_number,
                'user_id' => (int) $row->user_id,
            ];
        }

        return $grouped;
    }

    /** Members nobody has placed in a house yet (the no_house_assigned pool). */
    private function unassignedStudents(): array
    {
        return DB::table('students')
            ->where('is_active', true)
            ->whereNotNull('user_id')
            ->whereNotExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('house_assignments')
                    ->whereColumn('house_assignments.student_id', 'students.id')
                    ->whereNull('house_assignments.ended_at');
            })
            ->orderBy('student_number')
            ->get()
            ->map(fn ($row): object => (object) [
                'id' => (int) $row->id,
                'student_number' => $row->student_number,
                'user_id' => (int) $row->user_id,
            ])
            ->all();
    }

    /** @return array<int, int> house id => officer (or the house master) */
    private function officersByHouse(array $houseIds, int $adminId): array
    {
        $officers = [];

        foreach ($houseIds as $name => $id) {
            $officers[(int) $id] = C::officerId((string) $name, $houseIds) ?? $adminId;
        }

        return $officers;
    }
}
