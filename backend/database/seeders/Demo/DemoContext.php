<?php

namespace Database\Seeders\Demo;

use App\Enums\AccountStatus;
use App\Enums\UserRole;
use App\Models\House;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Shared vocabulary for the demo (mock data) seeders: the staff directory,
 * roster parsing and a deterministic value source.
 *
 * Determinism is the point — every random-looking figure is derived from an
 * md5 of a stable key (house, event title, student number…) rather than from
 * rand(), so re-running the seeders reproduces the same dataset and a second
 * run cannot contradict the first.
 */
final class DemoContext
{
    /** Shared demo password. Never reuse this outside a non-production seed. */
    public const PASSWORD = 'password';

    /** Every roster member's account lives under one of these mail domains. */
    public const MAIL_DOMAINS = [
        'Java' => 'java.cisc.test',
        'Python' => 'python.cisc.test',
        'Perl' => 'perl.cisc.test',
    ];

    /** Student-number house codes: 2026-PR-0001 style, unique per house+year. */
    public const HOUSE_CODES = [
        'Java' => 'JV',
        'Python' => 'PY',
        'Perl' => 'PR',
    ];

    /** Courses the council registers its members under. */
    public const COURSES = ['BSCS', 'BSIT', 'BSIS'];

    /**
     * Staff (non-student) demo accounts, so every role and every account
     * lifecycle state is reachable from the Users page.
     *
     * @var list<array{email: string, name: string, role: UserRole, house: ?string, status: AccountStatus}>
     */
    public const STAFF = [
        ['email' => 'housemaster@cisc.test', 'name' => 'Imelda R. Villamor', 'role' => UserRole::Admin, 'house' => null, 'status' => AccountStatus::Active],
        ['email' => 'officer.java@cisc.test', 'name' => 'Ana Liza M. Reyes', 'role' => UserRole::HouseOfficer, 'house' => 'Java', 'status' => AccountStatus::Active],
        ['email' => 'officer.python@cisc.test', 'name' => 'Marcus D. Villanueva', 'role' => UserRole::HouseOfficer, 'house' => 'Python', 'status' => AccountStatus::Active],
        ['email' => 'officer.perl@cisc.test', 'name' => 'Terpsichore N. Salazar', 'role' => UserRole::HouseOfficer, 'house' => 'Perl', 'status' => AccountStatus::Active],
        ['email' => 'officer.java.assistant@cisc.test', 'name' => 'Camille A. Sudario', 'role' => UserRole::HouseOfficer, 'house' => 'Java', 'status' => AccountStatus::Pending],
        ['email' => 'faculty.cabrera@cisc.test', 'name' => 'Dr. Rowena P. Cabrera', 'role' => UserRole::Faculty, 'house' => null, 'status' => AccountStatus::Active],
        ['email' => 'faculty.dizon@cisc.test', 'name' => 'Prof. Agaton L. Dizon', 'role' => UserRole::Faculty, 'house' => null, 'status' => AccountStatus::Active],
        ['email' => 'faculty.retired@cisc.test', 'name' => 'Dr. Serafin Q. Uba', 'role' => UserRole::Faculty, 'house' => null, 'status' => AccountStatus::Suspended],
        ['email' => 'alumni.perl@cisc.test', 'name' => 'Marife T. Baldemor', 'role' => UserRole::Student, 'house' => null, 'status' => AccountStatus::Deactivated],
    ];

    /**
     * Students deliberately kept out of generated attendance so a reviewer can
     * still scan the live QR as one of them (a duplicate check-in would be
     * rejected). The rule is reproducible: the two lowest-numbered 1st years
     * and the lowest-numbered 4th year of every house.
     *
     * @param  array<string, int>  $houseIds
     * @return list<int>
     */
    public static function reservedStudentIds(array $houseIds): array
    {
        $ids = [];

        foreach ($houseIds as $houseId) {
            foreach ([1, 4] as $yearLevel) {
                $ids = array_merge($ids, DB::table('students')
                    ->join('house_assignments', 'house_assignments.student_id', '=', 'students.id')
                    ->whereNull('house_assignments.ended_at')
                    ->where('house_assignments.house_id', $houseId)
                    ->where('students.year_level', $yearLevel)
                    ->where('students.is_active', true)
                    ->orderBy('students.student_number')
                    ->limit($yearLevel === 1 ? 2 : 1)
                    ->pluck('students.id')
                    ->map(fn ($id) => (int) $id)
                    ->all());
            }
        }

        return $ids;
    }

    private static ?string $hash = null;

    /** One bcrypt hash reused for every demo account (cost is the point). */
    public static function passwordHash(): string
    {
        return self::$hash ??= Hash::make(self::PASSWORD);
    }

    /**
     * The parsed roster for one house, ordered 1st → 4th year, females then
     * males inside each year level (the order the council reads its list in).
     *
     * @return list<array{student_number: string, seq: int, last_name: string, first_name: string, middle_name: ?string, course: string, year_level: int, sex: string, reserved: bool}>
     */
    public static function roster(string $houseName): array
    {
        $file = __DIR__.'/data/house_'.strtolower($houseName).'.php';
        $data = require $file;

        $rows = [];
        $enrolmentYear = self::enrolmentYear();

        foreach ($data['years'] as $yearLevel => $bySex) {
            // Seniority drives the year part of the student number: a 4th year
            // enrolled three academic years before a 1st year.
            $cohortYear = $enrolmentYear - ($yearLevel - 1);
            $sequence = 1;

            foreach (['female', 'male'] as $sex) {
                foreach ($bySex[$sex] ?? [] as $index => $raw) {
                    [$last, $first, $middle] = self::parseName($raw);

                    $rows[] = [
                        'student_number' => sprintf('%d-%s-%04d', $cohortYear, self::HOUSE_CODES[$houseName], $sequence),
                        'seq' => $sequence,
                        'last_name' => $last,
                        'first_name' => $first,
                        'middle_name' => $middle,
                        // Course is spread over the three programmes, differently
                        // per year level so the membership report has texture.
                        'course' => self::COURSES[($index + $yearLevel) % count(self::COURSES)],
                        'year_level' => $yearLevel,
                        'sex' => $sex,
                        // Head of each cohort list: kept un-deactivated,
                        // un-assigned-to-nothing and out of seeded attendance.
                        'reserved' => self::isReserved($yearLevel, $sequence),
                    ];

                    $sequence++;
                }
            }
        }

        return $rows;
    }

    /** The roster rows a reviewer should be able to log in as and still scan. */
    public static function isReserved(int $yearLevel, int $sequence): bool
    {
        return ($yearLevel === 1 && $sequence <= 2) || ($yearLevel === 4 && $sequence === 1);
    }

    /**
     * "SURNAME, GIVEN NAMES M." => ["Surname", "Given", "Names M."]
     * Surnames keep their own word breaks (De La Cruz, Dela Peña).
     *
     * @return array{0: string, 1: string, 2: ?string}
     */
    public static function parseName(string $raw): array
    {
        $clean = trim((string) preg_replace('/\s+/u', ' ', $raw));
        [$surname, $given] = array_pad(explode(',', $clean, 2), 2, '');

        $tokens = explode(' ', trim($given));
        $first = array_shift($tokens) ?? '';
        $middle = $tokens === [] ? null : implode(' ', $tokens);

        return [self::personName($surname), self::personName($first), $middle === null ? null : self::personName($middle)];
    }

    /** Title-case a personal name, keeping Roman numerals and "Jr." upper. */
    public static function personName(string $value): string
    {
        $title = mb_convert_case($value, MB_CASE_TITLE, 'UTF-8');

        return (string) preg_replace_callback(
            '/\b(ii|iii|iv|jr|sr|cj)\b\.?/i',
            fn (array $m): string => strtoupper($m[0]),
            $title
        );
    }

    /** Display name in natural order, used for users.full_name. */
    public static function fullName(array $person): string
    {
        return trim("{$person['first_name']} ".($person['middle_name'] ?? '')." {$person['last_name']}");
    }

    /**
     * A stable mailbox for one roster member. Collisions inside a house (the
     * rosters do repeat names across year levels) get a numeric suffix so the
     * users_email_lower_uq index is never violated.
     */
    public static function email(array $person, string $houseName, int $occurrence = 0): string
    {
        $local = self::slug($person['first_name']).'.'.self::slug($person['last_name']);

        return $local.($occurrence > 0 ? (string) $occurrence : '').'@'.self::MAIL_DOMAINS[$houseName];
    }

    public static function slug(string $value): string
    {
        $ascii = (string) preg_replace('/[^a-zA-Z]+/', ' ', $value);

        return strtolower(trim(str_replace(' ', '.', $ascii), '.'));
    }

    /** House id keyed by name; the houses are reference data from HouseSeeder. */
    public static function houseIds(): array
    {
        return House::query()->pluck('id', 'name')->all();
    }

    /**
     * Id of an active administrator (AdminSeeder's bootstrap account, or the
     * demo house master). Used as assigned_by / created_by on seeded rows.
     */
    public static function adminId(): ?int
    {
        return DB::table('users')
            ->where('role', UserRole::Admin->value)
            ->where('is_active', true)
            ->orderBy('id')
            ->value('id');
    }

    /** Id of the officer managing $houseName, if the demo staff was seeded. */
    public static function officerId(string $houseName, array $houseIds): ?int
    {
        return DB::table('users')
            ->where('role', UserRole::HouseOfficer->value)
            ->where('officer_house_id', $houseIds[$houseName] ?? 0)
            ->where('is_active', true)
            ->orderBy('id')
            ->value('id');
    }

    /** The four digit year the current cohort started its programme. */
    public static function enrolmentYear(): int
    {
        return (int) now()->format('Y');
    }

    // ---------------------------------------------------------------------
    // Deterministic value source.
    // ---------------------------------------------------------------------

    /** Unsigned 32-bit value derived from a stable key. */
    private static function seed(string $key): int
    {
        return (int) hexdec(substr(md5($key), 0, 8));
    }

    /** Inclusive integer in [$min, $max] for $key. */
    public static function intBetween(string $key, int $min, int $max): int
    {
        if ($max <= $min) {
            return $min;
        }

        return $min + self::seed($key) % ($max - $min + 1);
    }

    /** One element from $options for $key. */
    public static function pick(string $key, array $options)
    {
        return $options[self::intBetween($key, 0, count($options) - 1)];
    }

    /** True for roughly $percent of keys. */
    public static function chance(string $key, int $percent): bool
    {
        return self::intBetween($key, 0, 99) < $percent;
    }

    /** A pseudo-random float in [$min, $max) for $key, two decimals. */
    public static function floatBetween(string $key, float $min, float $max): float
    {
        $ratio = self::intBetween($key, 0, 10_000) / 10_000;

        return round($min + $ratio * ($max - $min), 4);
    }
}
