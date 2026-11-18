<?php

namespace Database\Seeders\Demo;

use App\Enums\AccountStatus;
use App\Enums\UserRole;
use App\Models\House;
use App\Models\User;
use Database\Seeders\Demo\DemoContext as C;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * People for the demo dataset: the staff accounts, the three house rosters
 * (one students row and one login per member) and the house assignment
 * history each member needs before events, attendance and points mean
 * anything.
 *
 * Writes are bulk (DB::table()->insert in chunks) rather than one model per
 * row: 735 roster members plus their accounts would otherwise turn a seed
 * into a minute-long model-hydration exercise. Natural keys (student_number,
 * email) keep a re-run idempotent.
 */
class DemoPeopleSeeder extends Seeder
{
    /** House copy shown on the Houses page (brand facts stay in HouseSeeder). */
    private const HOUSE_DESCRIPTIONS = [
        'Java' => 'Regal and energetic. Java pulls its colour from the old royal purple of the council banner and favours loud, well-rehearsed openings.',
        'Python' => 'Grounded and precise. Python keeps the ledger neat, fields the largest volunteering roster and rarely loses an attendance audit.',
        'Perl' => 'Bold and ceremonial. Perl is the ceremonial house — banners, chants and the loudest section of the quad.',
    ];

    /** Public: the audit trail seeder pairs house.transfer entries with these rows. */
    public const TRANSFER_REASONS = [
        'House transfer approved by the inter-house council',
        'Transfer requested after the family relocation',
    ];

    private const DEACTIVATION_REASONS = [
        'Separated from the programme',
        'On leave of absence — record retained',
    ];

    /**
     * Status reasons for the staff directory. Public because the audit trail
     * seeder recognises which account transitions it must explain by these
     * strings, not by guessing from the status alone.
     */
    public const SUSPENSION_REASON = 'Suspended pending review of incident report';

    public const GRADUATION_REASON = 'Graduated — access withdrawn, history retained';

    public const APPROVAL_PENDING_REASON = 'Awaiting council verification';

    /** Public: DemoAuditTrailSeeder logs each of these as a user.rejected move. */
    public const MEMBERSHIP_ENDED_REASON = 'Membership ended — account withdrawn';

    public function run(): void
    {
        $houseIds = C::houseIds();

        if ($houseIds === []) {
            $this->command?->error('DemoPeopleSeeder needs the houses reference data (HouseSeeder).');

            return;
        }

        $adminId = C::adminId();

        if ($adminId === null) {
            $this->command?->error('DemoPeopleSeeder needs at least one active administrator (AdminSeeder).');

            return;
        }

        $this->describeHouses($houseIds);
        $this->seedStaff($houseIds, $adminId);
        $this->seedRoster($houseIds, $adminId);

        $this->command?->info(sprintf(
            '  DemoPeopleSeeder: %d users, %d students, %d house assignments.',
            DB::table('users')->count(),
            DB::table('students')->count(),
            DB::table('house_assignments')->count(),
        ));
    }

    private function describeHouses(array $houseIds): void
    {
        foreach (self::HOUSE_DESCRIPTIONS as $name => $description) {
            if (isset($houseIds[$name])) {
                House::query()->whereKey($houseIds[$name])->update(['description' => $description]);
            }
        }
    }

    /**
     * Staff accounts, one per role and per lifecycle state worth showing.
     * Keyed on email, so re-running adjusts rather than duplicates them.
     */
    private function seedStaff(array $houseIds, int $adminId): void
    {
        $hash = C::passwordHash();

        foreach (C::STAFF as $person) {
            $existing = User::query()->whereRaw('lower(email) = ?', [strtolower($person['email'])])->first();

            $attributes = [
                'password_hash' => $hash,
                'full_name' => $person['name'],
                'role' => $person['role'],
                'officer_house_id' => $person['role'] === UserRole::HouseOfficer
                    ? ($houseIds[$person['house']] ?? null)
                    : null,
            ];

            if ($existing === null) {
                $user = User::create($attributes + [
                    'email' => $person['email'],
                    'account_status' => $person['status'],
                ]);
            } else {
                $existing->forceFill($attributes)->save();
                $user = $existing;
            }

            // markStatus keeps is_active and account_status in step and records
            // who drove the transition, which the Users page details panel shows.
            if ($person['status'] !== AccountStatus::Active) {
                $user->markStatus(
                    $person['status'],
                    $adminId,
                    match ($person['status']) {
                        AccountStatus::Pending => self::APPROVAL_PENDING_REASON,
                        AccountStatus::Suspended => self::SUSPENSION_REASON,
                        default => self::GRADUATION_REASON,
                    },
                );
                $user->save();
            }

            DB::table('users')
                ->where('id', $user->id)
                ->update(['last_login_at' => C::chance('staff.login|'.$user->id, $person['status'] === AccountStatus::Active ? 100 : 20)
                    ? now()->subDays(C::intBetween('staff.days|'.$user->id, 0, 21))->subHours(C::intBetween('staff.hours|'.$user->id, 0, 23))
                    : null,
                ]);
        }
    }

    /**
     * The three rosters: users first (students.user_id points at them), then
     * the students rows, then the assignment history.
     */
    private function seedRoster(array $houseIds, int $adminId): void
    {
        $knownNumbers = DB::table('students')->pluck('student_number')->flip()->all();
        $knownEmails = array_change_key_case(DB::table('users')->pluck('email', 'email')->flip()->all(), CASE_LOWER);
        $assigned = DB::table('house_assignments')->pluck('student_id')->flip()->all();

        foreach (array_keys($houseIds) as $houseName) {
            if (! isset(C::MAIL_DOMAINS[$houseName])) {
                continue;
            }

            $people = $this->prepare($houseName, $knownNumbers, $knownEmails);

            if ($people === []) {
                continue;
            }

            $userIds = $this->insertAccounts($people, $adminId);
            $studentIds = $this->insertStudents($people, $userIds);

            $this->insertAssignments($people, $studentIds, $houseIds, $adminId, $assigned);
        }
    }

    /**
     * Roster rows minus anything already in the database, with a unique
     * mailbox per person (the rosters do repeat a name across year levels).
     */
    private function prepare(string $houseName, array $knownNumbers, array $knownEmails): array
    {
        $people = [];

        foreach (C::roster($houseName) as $row) {
            if (isset($knownNumbers[$row['student_number']])) {
                continue;
            }

            $email = C::email($row, $houseName);
            $occurrence = 1;

            while (isset($knownEmails[strtolower($email)])) {
                $email = C::email($row, $houseName, $occurrence++);
            }

            $knownEmails[strtolower($email)] = true;

            $people[] = $row + [
                'house' => $houseName,
                'email' => $email,
                'full_name' => C::fullName($row),
            ];
        }

        return $people;
    }

    /** @return array<string, int> email => user id */
    private function insertAccounts(array $people, int $adminId): array
    {
        $hash = C::passwordHash();
        $rows = [];

        foreach ($people as $person) {
            $lastLogin = C::chance('roster.login|'.$person['student_number'], 72)
                ? now()->subDays(C::intBetween('roster.days|'.$person['student_number'], 0, 34))
                    ->subHours(C::intBetween('roster.hours|'.$person['student_number'], 0, 23))
                : null;

            $status = $this->accountStatus($person);

            $rows[] = [
                'email' => $person['email'],
                'password_hash' => $hash,
                'full_name' => $person['full_name'],
                'role' => UserRole::Student->value,
                'officer_house_id' => null,
                // A few members are deliberately left off the ladder so the
                // approval queue and the deactivated filter have real rows.
                'is_active' => $status->allowsLogin(),
                'account_status' => $status->value,
                'status_changed_by' => $status === AccountStatus::Active ? null : $adminId,
                'status_reason' => $status === AccountStatus::Active ? null : $this->statusReason($person),
                'failed_logins' => C::chance('roster.failed|'.$person['student_number'], 8)
                    ? C::intBetween('roster.failed_count|'.$person['student_number'], 1, 3)
                    : 0,
                'last_login_at' => $lastLogin,
                'created_at' => now()->subDays(C::intBetween('roster.created|'.$person['student_number'], 30, 400)),
                'updated_at' => now(),
            ];
        }

        foreach (array_chunk($rows, 400) as $chunk) {
            DB::table('users')->insert($chunk);
        }

        $emails = array_column($people, 'email');
        $ids = [];

        foreach (array_chunk($emails, 400) as $chunk) {
            $ids += DB::table('users')->whereIn('email', $chunk)->pluck('id', 'email')->all();
        }

        return $ids;
    }

    /** @return array<string, int> student_number => student id */
    private function insertStudents(array $people, array $userIds): array
    {
        $rows = [];

        foreach ($people as $person) {
            $deactivatedAt = $this->isDeactivated($person)
                ? now()->subDays(C::intBetween('roster.gone|'.$person['student_number'], 3, 120))
                : null;

            $rows[] = [
                'student_number' => $person['student_number'],
                'user_id' => $userIds[$person['email']] ?? null,
                'first_name' => $person['first_name'],
                'middle_name' => $person['middle_name'],
                'last_name' => $person['last_name'],
                'course' => $person['course'],
                'year_level' => $person['year_level'],
                'is_active' => $deactivatedAt === null,
                'deactivated_at' => $deactivatedAt,
                'created_at' => now()->subDays(C::intBetween('roster.created|'.$person['student_number'], 30, 400)),
                'updated_at' => now(),
            ];
        }

        foreach (array_chunk($rows, 400) as $chunk) {
            DB::table('students')->insert($chunk);
        }

        $numbers = array_column($people, 'student_number');
        $ids = [];

        foreach (array_chunk($numbers, 400) as $chunk) {
            $ids += DB::table('students')->whereIn('student_number', $chunk)->pluck('id', 'student_number')->all();
        }

        return $ids;
    }

    /**
     * One open assignment per member, plus the interesting edge cases:
     * transferred members (closed row + new row), departed members (closed
     * row only) and a thin tail of members nobody has placed yet.
     */
    private function insertAssignments(array $people, array $studentIds, array $houseIds, int $adminId, array $alreadyAssigned): void
    {
        $rows = [];

        foreach ($people as $person) {
            $studentId = $studentIds[$person['student_number']] ?? null;

            if ($studentId === null || isset($alreadyAssigned[$studentId])) {
                continue;
            }

            $key = $person['student_number'];
            $houseId = $houseIds[$person['house']];
            $joinedDaysAgo = $this->yearsAgo($person['year_level']) + C::intBetween("roster.jitter|{$key}", 0, 14);
            $joinedAt = now()->subDays($joinedDaysAgo);

            if ($this->isUnassigned($person)) {
                // No row at all: the roster page shows "Unassigned" and a
                // check-in for this member is rejected with no_house_assigned.
                continue;
            }

            if ($this->isDeactivated($person)) {
                $leftAt = now()->subDays(C::intBetween("roster.left|{$key}", 1, 60));

                $rows[] = $this->assignment($studentId, $houseId, $adminId, $joinedAt, $leftAt, C::pick("roster.left_reason|{$key}", self::DEACTIVATION_REASONS));

                continue;
            }

            if ($this->isTransfer($person)) {
                // History is never rewritten: the old membership is closed with
                // its own row and the new house gets a fresh open one. The move
                // lands ≥50 days ago (so it predates every seeded event, making
                // current membership the only one reports will see) but always
                // after the join date, satisfying house_assignments_period.
                $movedDaysAgo = C::intBetween("roster.moved|{$key}", 50, max(51, $joinedDaysAgo - 20));
                $movedAt = now()->subDays($movedDaysAgo);

                $rows[] = $this->assignment($studentId, $this->formerHouseId($person, $houseIds), $adminId, $joinedAt, $movedAt, C::pick("roster.reason|{$key}", self::TRANSFER_REASONS));
                $rows[] = $this->assignment($studentId, $houseId, $adminId, $movedAt->copy()->addDay(), null, 'Transferred into the house');

                continue;
            }

            $rows[] = $this->assignment($studentId, $houseId, $adminId, $joinedAt, null, 'Freshman house allocation');
        }

        foreach (array_chunk($rows, 400) as $chunk) {
            DB::table('house_assignments')->insert($chunk);
        }
    }

    /**
     * One house_assignments row. $from and $until are Carbon instances (or
     * anything the driver can bind); $until null means the membership is open.
     */
    private function assignment(int $studentId, int $houseId, int $adminId, $from, $until, string $reason): array
    {
        return [
            'student_id' => $studentId,
            'house_id' => $houseId,
            'assigned_by' => $adminId,
            'assigned_at' => $from,
            'ended_at' => $until,
            'reason' => $reason,
        ];
    }

    // -----------------------------------------------------------------------
    // Which shape of record a roster row becomes. All five predicates are
    // derived from the student number, so they are stable across re-runs and
    // the reserved demo logins can be excluded explicitly.
    // -----------------------------------------------------------------------

    private function formerHouseId(array $person, array $houseIds): int
    {
        $others = array_values(array_filter(
            array_keys($houseIds),
            fn (string $name): bool => $name !== $person['house'] && isset(C::MAIL_DOMAINS[$name])
        ));

        return $houseIds[C::pick('roster.former|'.$person['student_number'], $others)];
    }

    private function isUnassigned(array $person): bool
    {
        return ! $person['reserved'] && C::chance('roster.unassigned|'.$person['student_number'], 3);
    }

    private function isDeactivated(array $person): bool
    {
        return ! $person['reserved'] && ! $this->isUnassigned($person)
            && C::chance('roster.deactivated|'.$person['student_number'], 2);
    }

    private function isTransfer(array $person): bool
    {
        return ! $person['reserved'] && ! $this->isUnassigned($person) && ! $this->isDeactivated($person)
            && C::chance('roster.transfer|'.$person['student_number'], 3);
    }

    private function accountStatus(array $person): AccountStatus
    {
        if ($this->isDeactivated($person)) {
            return AccountStatus::Deactivated;
        }

        if (! $person['reserved'] && C::chance('roster.pending|'.$person['student_number'], 2)) {
            return AccountStatus::Pending;
        }

        return AccountStatus::Active;
    }

    private function statusReason(array $person): string
    {
        return $this->accountStatus($person) === AccountStatus::Pending
            ? 'Registration submitted, awaiting council approval'
            : self::MEMBERSHIP_ENDED_REASON;
    }

    /** Roughly how long ago the year level's cohort first joined, in days. */
    private function yearsAgo(int $yearLevel): int
    {
        return [1 => 95, 2 => 460, 3 => 825, 4 => 1190][$yearLevel] ?? 95;
    }
}
