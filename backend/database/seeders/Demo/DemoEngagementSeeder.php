<?php

namespace Database\Seeders\Demo;

use App\Enums\AccountStatus;
use App\Enums\EventStatus;
use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\User;
use Database\Seeders\Demo\DemoContext as C;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Everything that happens *around* the check-ins: the point rules and the
 * house ledger they drive, the announcement feed, and the in-app inboxes those
 * two fan out into.
 *
 * The ledger is authored rather than random, because the standings are the one
 * number every screen is judged by. Its shape is deliberate:
 *
 *  - Java and Python finish level at 195 points each, so the house_rankings
 *    view (RANK(), not ROW_NUMBER()) has to show a genuine tie for first.
 *  - Perl sits on 170 non-voided points, plus one reversed 40-point award. Had
 *    that void not been recorded, Perl would have topped the table — which is
 *    exactly the correction story the points page and the audit trail show.
 *  - Penalties are negative rows, never edits, and one award points at a
 *    cancelled event so the "needs event or rule" rule is visible in both
 *    shapes.
 *
 * Notifications follow the same audience rule the live app uses (admins, the
 * house's own officer and its active members). Deliveries for older news are
 * thinned to a share of that audience: a full fan-out of every seeded
 * announcement would put ~700 inbox rows on a dataset nobody asked for, and an
 * unread badge does not need 700 recipients to look real.
 */
class DemoEngagementSeeder extends Seeder
{
    /** Live event title, used to date its awards "minutes ago". */
    private const LIVE_EVENT = 'Inter-house Quiz Bowl (Live)';

    /** Cancelled event holding the reversed award. */
    private const VOIDED_EVENT = 'Rain-postponed Field Day';

    /**
     * The two account moves this seeder drives. Their reason strings are the
     * handle DemoAuditTrailSeeder uses to write the matching audit rows, so
     * they are constants rather than inline text. reject() deactivates with a
     * mandatory reason — the enum has no separate "rejected" status (D-08).
     */
    public const REJECTED_REASON = 'Council could not match the registrant to a class list.';

    public const RESTORED_REASON = 'Membership confirmed with the registrar; account restored.';

    /**
     * Point rules, the ledger and the feed are public because the names,
     * remarks and titles are the natural key DemoAuditTrailSeeder uses to
     * recognise "these are the demo's rows".
     *
     * @var list<array<string, mixed>>
     */
    public const RULES = [
        ['name' => 'Event participation', 'points' => 10, 'description' => 'Awarded to a house for taking part in an inter-house activity.', 'active' => true],
        ['name' => 'House representation', 'points' => 25, 'description' => 'A member representing the house in a council or school-wide capacity.', 'active' => true],
        ['name' => 'Inter-house fixture win', 'points' => 50, 'description' => 'First place in a scored inter-house fixture.', 'active' => true],
        ['name' => 'Inter-house runner-up', 'points' => 30, 'description' => 'Second place in a scored inter-house fixture.', 'active' => true],
        ['name' => 'Sportsmanship commendation', 'points' => 15, 'description' => 'Commendation by the council for conduct off the court.', 'active' => true],
        ['name' => 'Community service volunteering', 'points' => 20, 'description' => 'Volunteer hours logged for a community service activity.', 'active' => true],
        ['name' => 'Late arrival to a house activity', 'points' => -5, 'description' => 'Penalty for arriving after the activity has begun.', 'active' => true],
        ['name' => 'Unexcused absence from a house event', 'points' => -10, 'description' => 'Penalty for a member absent without an approved excuse.', 'active' => true],
        ['name' => 'Uniform inspection (retired)', 'points' => 5, 'description' => 'Retired after 2025–26; kept because past awards reference it.', 'active' => false],
    ];

    /**
     * The point ledger. `by` is who signs the row: the house's own officer, or
     * the house master for cross-house standings. `void` carries the reversal
     * reason and makes the row a correction rather than a live total.
     *
     * @var list<array<string, mixed>>
     */
    public const LEDGER = [
        // House Olympics — Opening Ceremony (all three houses).
        ['house' => 'Java', 'event' => 'House Olympics — Opening Ceremony', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Olympics opening ceremony — full section turnout', 'by' => 'officer'],
        ['house' => 'Java', 'event' => 'Inter-house Basketball: Java vs Perl', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Basketball fixture — players and supporters checked in', 'by' => 'officer'],
        ['house' => 'Java', 'event' => 'Inter-house Basketball: Java vs Perl', 'rule' => 'Inter-house fixture win', 'points' => 50, 'remarks' => 'Basketball fixture — first place', 'by' => 'admin'],
        ['house' => 'Java', 'event' => 'Inter-house Basketball: Java vs Perl', 'rule' => 'House representation', 'points' => 25, 'remarks' => 'Hosted the basketball fixture at the covered court', 'by' => 'officer'],
        ['house' => 'Java', 'event' => 'House Choir Showcase', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Choir showcase — house set performed', 'by' => 'officer'],
        ['house' => 'Java', 'event' => 'Community Blood Drive', 'rule' => 'Community service volunteering', 'points' => 20, 'remarks' => 'Blood drive — 20 volunteer hours logged', 'by' => 'officer'],
        ['house' => 'Java', 'event' => 'Community Blood Drive', 'rule' => 'Sportsmanship commendation', 'points' => 15, 'remarks' => 'Blood drive — queue marshalling commendation', 'by' => 'admin'],
        ['house' => 'Java', 'event' => 'Community Blood Drive', 'rule' => 'Late arrival to a house activity', 'points' => -5, 'remarks' => 'Colour squad reported 40 minutes late to setup', 'by' => 'officer'],
        ['house' => 'Java', 'event' => self::LIVE_EVENT, 'rule' => 'Event participation', 'points' => 15, 'remarks' => 'Quiz bowl — round one complete', 'by' => 'admin'],
        ['house' => 'Java', 'event' => null, 'rule' => 'House representation', 'points' => 25, 'remarks' => 'Council address at the general assembly', 'by' => 'admin'],
        ['house' => 'Java', 'event' => null, 'rule' => 'Community service volunteering', 'points' => 20, 'remarks' => 'Off-campus tutoring roster, spring term', 'by' => 'officer'],

        // Python.
        ['house' => 'Python', 'event' => 'House Olympics — Opening Ceremony', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Olympics opening ceremony — full section turnout', 'by' => 'officer'],
        ['house' => 'Python', 'event' => 'House Olympics — Opening Ceremony', 'rule' => 'House representation', 'points' => 25, 'remarks' => 'Read the founders’ charge at the opening ceremony', 'by' => 'admin'],
        ['house' => 'Python', 'event' => 'House Choir Showcase', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Choir showcase — house set performed', 'by' => 'officer'],
        ['house' => 'Python', 'event' => 'House Choir Showcase', 'rule' => 'Inter-house fixture win', 'points' => 50, 'remarks' => 'Choir showcase — first place', 'by' => 'admin'],
        ['house' => 'Python', 'event' => 'House Choir Showcase', 'rule' => 'Sportsmanship commendation', 'points' => 15, 'remarks' => 'Shared the risers with the Perl section', 'by' => 'admin'],
        ['house' => 'Python', 'event' => 'Community Blood Drive', 'rule' => 'Community service volunteering', 'points' => 20, 'remarks' => 'Blood drive — largest volunteering roster', 'by' => 'officer'],
        ['house' => 'Python', 'event' => 'Community Blood Drive', 'rule' => 'House representation', 'points' => 25, 'remarks' => 'Blood drive — coordinated with the local chapter', 'by' => 'admin'],
        ['house' => 'Python', 'event' => 'Community Blood Drive', 'rule' => 'Unexcused absence from a house event', 'points' => -10, 'remarks' => 'Four registered volunteers did not report', 'by' => 'officer'],
        ['house' => 'Python', 'event' => self::LIVE_EVENT, 'rule' => 'Event participation', 'points' => 15, 'remarks' => 'Quiz bowl — round one complete', 'by' => 'admin'],
        ['house' => 'Python', 'event' => null, 'rule' => 'House representation', 'points' => 25, 'remarks' => 'Ran the computer laboratory open-study desk', 'by' => 'officer'],
        ['house' => 'Python', 'event' => null, 'rule' => 'Community service volunteering', 'points' => 10, 'remarks' => 'Campus clean-up, two members credited', 'by' => 'officer'],

        // Perl — currently ahead on the field, then pulled back by the reversal.
        ['house' => 'Perl', 'event' => 'House Olympics — Opening Ceremony', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Olympics opening ceremony — full section turnout', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => 'House Olympics — Opening Ceremony', 'rule' => 'Sportsmanship commendation', 'points' => 15, 'remarks' => 'Best parade section, judged by the council', 'by' => 'admin'],
        ['house' => 'Perl', 'event' => 'Inter-house Basketball: Java vs Perl', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Basketball fixture — players and supporters checked in', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => 'Inter-house Basketball: Java vs Perl', 'rule' => 'Inter-house runner-up', 'points' => 30, 'remarks' => 'Basketball fixture — second place', 'by' => 'admin'],
        ['house' => 'Perl', 'event' => 'Perl Coding Sprint', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Coding sprint — all relay teams finished', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => 'Perl Coding Sprint', 'rule' => 'House representation', 'points' => 25, 'remarks' => 'Coding sprint — hosted the judges panel', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => 'House Choir Showcase', 'rule' => 'Event participation', 'points' => 10, 'remarks' => 'Choir showcase — house set performed', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => 'House Choir Showcase', 'rule' => 'Inter-house runner-up', 'points' => 30, 'remarks' => 'Choir showcase — second place', 'by' => 'admin'],
        ['house' => 'Perl', 'event' => 'Community Blood Drive', 'rule' => 'Community service volunteering', 'points' => 20, 'remarks' => 'Blood drive — refreshments station manned all day', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => 'Community Blood Drive', 'rule' => 'Late arrival to a house activity', 'points' => -5, 'remarks' => 'Banner crew arrived after the drive opened', 'by' => 'officer'],
        ['house' => 'Perl', 'event' => self::LIVE_EVENT, 'rule' => 'Event participation', 'points' => 15, 'remarks' => 'Quiz bowl — round one complete', 'by' => 'admin'],
        [
            'house' => 'Perl',
            'event' => self::VOIDED_EVENT,
            'rule' => 'Inter-house fixture win',
            'points' => 40,
            'remarks' => 'Field day tug-of-war — first place',
            'by' => 'admin',
            'void' => 'Points recorded against the field day, which was cancelled for weather; reversed on council audit.',
        ],
    ];

    /**
     * The announcement feed. `published` is a day offset (null keeps the row a
     * draft), `notify` the share of the audience that keeps an inbox row.
     *
     * @var list<array<string, mixed>>
     */
    public const ANNOUNCEMENTS = [
        [
            'title' => 'House Olympics results and standings',
            'body' => 'The opening ceremony is closed and the first fixtures are scored. Standings are on the landing page and will move as the council posts corrections. Any house that believes a result was recorded wrongly should file a correction with the house master before the next fixture.',
            'house' => null,
            'author' => 'admin',
            'pinned' => false,
            'published' => -41,
            'expires' => null,
            'notify' => 45,
        ],
        [
            'title' => 'Inter-house basketball: Java takes the court',
            'body' => 'Java held the covered court and finished the fixture first, with Perl as runner-up. Supporters who checked in inside the court geofence have their attendance recorded automatically; anyone whose phone would not lock on a position was written up manually by the house officer.',
            'house' => null,
            'author' => 'admin',
            'pinned' => false,
            'published' => -27,
            'expires' => null,
            'notify' => 60,
        ],
        [
            'title' => 'Perl house: coding sprint briefing',
            'body' => 'Relay teams report to Computer Laboratory 3 fifteen minutes before the sprint. The geofence is tight to the laboratory door, so stay inside it once you have checked in or your position will be rejected as outside the venue.',
            'house' => 'Perl',
            'author' => 'officer',
            'pinned' => false,
            'published' => -22,
            'expires' => -18,
            'notify' => 100,
        ],
        [
            'title' => 'Quiz bowl is live — check in at the Learning Commons',
            'body' => 'Round one is running now in Mabini Learning Commons. Scan the QR on the front screen; it changes every thirty seconds, so a token you screenshotted earlier will not be accepted. Round two standings are posted when the buzzer round ends.',
            'house' => null,
            'author' => 'admin',
            'pinned' => true,
            'published' => 0,
            'expires' => null,
            'notify' => 100,
        ],
        [
            'title' => 'Founders’ Day parade: rehearsal slots',
            'body' => 'Each house gets a forty-minute rehearsal slot on the quad before the parade. Sections must be formed before their slot starts. Attendance at rehearsal counts toward house points the same way the parade itself does.',
            'house' => null,
            'author' => 'admin',
            'pinned' => false,
            'published' => -2,
            'expires' => 6,
            'notify' => 100,
        ],
        [
            'title' => 'Blood drive volunteers: thank you',
            'body' => 'The community blood drive closed with more registered donors than last term. Volunteer hours have been credited to every house, and the four Python members who did not report have been recorded as an unexcused absence.',
            'house' => 'Python',
            'author' => 'officer',
            'pinned' => false,
            'published' => -2,
            'expires' => 4,
            'notify' => 100,
        ],
        [
            'title' => 'Year-end assembly notice (draft)',
            'body' => 'Draft for the council: date, venue and section allocation for the year-end house assembly are still unconfirmed. This notice should not be published until the parade results are in.',
            'house' => null,
            'author' => 'admin',
            'pinned' => false,
            'published' => null,
            'expires' => null,
            'notify' => 0,
        ],
    ];

    /** Inbox rows the demo writes for account housekeeping, and their cleanup key. */
    private const SYSTEM_TITLES = [
        'Account approval needed',
        'Your account has been restored',
    ];

    public function run(): void
    {
        $houseIds = C::houseIds();
        $adminId = C::adminId();

        if ($houseIds === [] || $adminId === null) {
            $this->command?->error('DemoEngagementSeeder needs the houses and an admin (run DemoPeopleSeeder first).');

            return;
        }

        $events = $this->eventsByTitle();

        if ($events === []) {
            $this->command?->error('DemoEngagementSeeder needs the demo calendar (run DemoEventsSeeder first).');

            return;
        }

        $signers = $this->signers($houseIds, $adminId);
        $ruleIds = $this->seedRules($adminId);
        $awards = $this->seedLedger($houseIds, $ruleIds, $events, $signers, $adminId);
        $announcements = $this->seedAnnouncements($houseIds, $signers, $adminId);

        // A couple of accounts move of their own accord so the approval queue,
        // the rejected filter and a restored account all have a live example.
        $moved = $this->shiftAccountStates($adminId);

        $delivered = $this->seedNotifications($houseIds, $awards, $announcements, $events, $adminId, $moved);

        $this->command?->info(sprintf(
            '  DemoEngagementSeeder: %d point rules, %d ledger rows, %d announcements, %d notifications.',
            count($ruleIds),
            count($awards),
            count($announcements),
            $delivered
        ));

        foreach (DB::table('house_rankings')->orderBy('rank')->get() as $row) {
            $this->command?->line(sprintf('      rank %d — %s: %d points', $row->rank, $row->name, $row->total_points));
        }
    }

    /** @return array<string, int> rule name => id */
    private function seedRules(int $adminId): array
    {
        $now = now();
        $ids = [];

        foreach (self::RULES as $index => $rule) {
            $existing = DB::table('point_rules')->where('name', $rule['name'])->value('id');

            if ($existing !== null) {
                $ids[$rule['name']] = (int) $existing;

                continue;
            }

            $createdAt = $now->copy()->subDays(120 - $index * 4);

            $ids[$rule['name']] = (int) DB::table('point_rules')->insertGetId([
                'name' => $rule['name'],
                'description' => $rule['description'],
                'points' => $rule['points'],
                'is_active' => $rule['active'],
                'created_by' => $adminId,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);
        }

        return $ids;
    }

    /**
     * Write the ledger. Rows are matched on their remark — the only column
     * unique enough to be a natural key — so a re-run replaces its own work
     * instead of stacking a second copy of every fixture.
     *
     * @return list<array<string, mixed>> the rows written, for notification fan-out
     */
    private function seedLedger(array $houseIds, array $ruleIds, array $events, array $signers, int $adminId): array
    {
        $remarks = array_column(self::LEDGER, 'remarks');
        DB::table('point_awards')->whereIn('remarks', $remarks)->delete();

        $rows = [];

        foreach (self::LEDGER as $entry) {
            $event = $entry['event'] !== null ? ($events[$entry['event']] ?? null) : null;
            $houseId = (int) $houseIds[$entry['house']];
            $awardedAt = $this->awardedAt($entry, $event);

            $void = $entry['void'] ?? null;

            $rows[] = [
                'house_id' => $houseId,
                'event_id' => $event?->id,
                'rule_id' => $ruleIds[$entry['rule']] ?? null,
                'points' => (int) $entry['points'],
                'remarks' => $entry['remarks'],
                'awarded_by' => $entry['by'] === 'admin' ? $adminId : ($signers[$entry['house']] ?? $adminId),
                'awarded_at' => $awardedAt,
                // Void data is all-or-nothing (point_awards_void_complete); an
                // unvoided row keeps all three columns null.
                'voided_at' => $void !== null ? $awardedAt->copy()->addDays(1) : null,
                'voided_by' => $void !== null ? $adminId : null,
                'void_reason' => $void,
            ];
        }

        DB::table('point_awards')->insert($rows);

        return $rows;
    }

    /** When the award was signed: shortly after the event, or recently for a rule-only row. */
    private function awardedAt(array $entry, $event): Carbon
    {
        $key = str_replace(' ', '_', (string) $entry['remarks']);

        if ($event === null) {
            return now()->subDays(C::intBetween("eng.days|{$key}", 4, 38))->subMinutes(C::intBetween("eng.min|{$key}", 0, 300));
        }

        if ($event->title === self::LIVE_EVENT) {
            // Mid-event: the council signs a round result while the next one runs.
            return now()->subMinutes(C::intBetween("eng.live|{$key}", 3, 50));
        }

        return Carbon::parse($event->ends_at)->subMinutes(C::intBetween("eng.at|{$key}", 5, 95));
    }

    /**
     * The announcement feed, keyed on title. Publishing timestamps are spread
     * over the term so the feed shows pinned, house-scoped, expiring, already
     * expired and draft rows at once.
     *
     * @return list<array<string, mixed>>
     */
    private function seedAnnouncements(array $houseIds, array $signers, int $adminId): array
    {
        $titles = array_column(self::ANNOUNCEMENTS, 'title');
        DB::table('announcements')->whereIn('title', $titles)->delete();

        $written = [];

        foreach (self::ANNOUNCEMENTS as $spec) {
            $publishedAt = $spec['published'] === null
                ? null
                : ($spec['published'] === 0
                    ? now()->subMinutes(C::intBetween('eng.pin', 10, 40))
                    : now()->subDays(abs((int) $spec['published']))->setTime(8, 30)->addMinutes(C::intBetween('eng.pub|'.$spec['title'], 0, 200)));

            $expiresAt = $spec['expires'] === null
                ? null
                : now()->addDays((int) $spec['expires'])->setTime(17, 0);

            $houseId = $spec['house'] === null ? null : (int) $houseIds[$spec['house']];

            $id = (int) DB::table('announcements')->insertGetId([
                'title' => $spec['title'],
                'body' => $spec['body'],
                'house_id' => $houseId,
                'is_pinned' => $spec['pinned'],
                'author_id' => $spec['author'] === 'admin' ? $adminId : ($signers[(string) $spec['house']] ?? $adminId),
                'published_at' => $publishedAt,
                'expires_at' => $expiresAt,
                'created_at' => ($publishedAt ?? now())->copy()->subHours(6),
            ]);

            $written[] = [
                'id' => $id,
                'title' => $spec['title'],
                'body' => $spec['body'],
                'house_id' => $houseId,
                'published_at' => $publishedAt,
                'notify' => (int) $spec['notify'],
            ];
        }

        return $written;
    }

    /**
     * Two account states worth having a live example of: one pending registrant
     * the council turned down, and one withdrawn member whose account was
     * restored. Status is set through the model so is_active and account_status
     * stay in step with the users_account_status_is_active_consistent check.
     *
     * @return array{rejected: ?int, restored: ?int} the accounts that moved
     */
    private function shiftAccountStates(int $adminId): array
    {
        $moved = ['rejected' => null, 'restored' => null];

        $rejected = DB::table('users as u')
            ->join('students as s', 's.user_id', '=', 'u.id')
            ->where('u.account_status', AccountStatus::Pending->value)
            ->orderBy('u.id', 'desc')
            ->value('u.id');

        if ($rejected !== null) {
            $user = User::find((int) $rejected);
            $user?->markStatus(AccountStatus::Deactivated, $adminId, self::REJECTED_REASON);
            $user?->save();

            $moved['rejected'] = (int) $rejected;
        }

        $restored = DB::table('users as u')
            ->join('students as s', 's.user_id', '=', 'u.id')
            ->where('u.account_status', AccountStatus::Deactivated->value)
            ->where('u.id', '!=', $rejected)
            ->orderBy('u.id')
            ->value('u.id');

        if ($restored !== null) {
            $user = User::find((int) $restored);
            $user?->markStatus(AccountStatus::Active, $adminId, self::RESTORED_REASON);
            $user?->save();

            // The student record comes back too; the closed house assignment
            // stays closed, so this member reads as an active, unassigned
            // student until the council places them again.
            DB::table('students')
                ->where('user_id', $restored)
                ->update(['is_active' => true, 'deactivated_at' => null]);

            $moved['restored'] = (int) $restored;
        }

        return $moved;
    }

    /**
     * Inbox rows for everything just published. Titles are the natural key for
     * cleanup, so re-running replaces this seeder's deliveries only.
     *
     * @return int rows written
     */
    private function seedNotifications(array $houseIds, array $awards, array $announcements, array $events, int $adminId, array $moved): int
    {
        $titles = array_column($announcements, 'title');
        $titles = array_merge($titles, self::SYSTEM_TITLES);

        foreach ($awards as $award) {
            $titles[] = $this->awardTitle((int) $award['points']);
        }

        foreach ($events as $event) {
            $titles[] = "New event: {$event->title}";
            $titles[] = "Reminder: {$event->title} starts ".strtolower(Carbon::parse($event->starts_at)->diffForHumans());
        }

        DB::table('notifications')->whereIn('title', array_values(array_unique($titles)))->delete();

        $audience = $this->audience($houseIds);
        $rows = [];

        // Announcements: what the live app delivers on publish — one row per
        // audience member, body trimmed to the same 500 characters.
        foreach ($announcements as $announcement) {
            if ($announcement['published_at'] === null || $announcement['notify'] === 0) {
                continue;
            }

            $recipients = $this->subset(
                $announcement['house_id'] === null ? $audience['all'] : ($audience['house'][$announcement['house_id']] ?? []),
                'eng.ann|'.$announcement['id'],
                $announcement['notify']
            );

            $rows = array_merge($rows, $this->inboxRows(
                $recipients,
                NotificationType::Announcement,
                $announcement['title'],
                mb_substr($announcement['body'], 0, 500),
                $announcement['published_at'],
                ['announcement_id' => $announcement['id']]
            ));
        }

        // Point awards: the same wording PointService::award() uses.
        foreach ($awards as $award) {
            $recipients = $this->subset(
                $audience['house'][$award['house_id']] ?? [],
                'eng.award|'.str_replace(' ', '_', (string) $award['remarks']),
                5
            );

            $rows = array_merge($rows, $this->inboxRows(
                $recipients,
                NotificationType::PointsAwarded,
                $this->awardTitle((int) $award['points']),
                $award['remarks'],
                $award['awarded_at'],
                []
            ));
        }

        // New-event notices for what is still ahead, and a reminder for the one
        // event inside the scheduler's 24 hour look-ahead window.
        foreach ($events as $event) {
            if ($event->status !== EventStatus::Scheduled->value && $event->status !== EventStatus::Ongoing->value) {
                continue;
            }

            $invitedHouseIds = array_map('intval', DB::table('event_houses')->where('event_id', $event->id)->pluck('house_id')->all());
            $recipients = $this->audienceForHouses($audience, $invitedHouseIds, 40);

            $rows = array_merge($rows, $this->inboxRows(
                $recipients,
                NotificationType::EventCreated,
                "New event: {$event->title}",
                mb_substr((string) $event->description, 0, 500),
                Carbon::parse($event->created_at),
                ['event_id' => $event->id]
            ));

            $startsInHours = (Carbon::parse($event->starts_at)->timestamp - now()->timestamp) / 3600;

            if ($event->status === EventStatus::Scheduled->value && $startsInHours > 0 && $startsInHours <= 24) {
                $reminded = $this->audienceForHouses($audience, $invitedHouseIds, 30);

                $rows = array_merge($rows, $this->inboxRows(
                    $reminded,
                    NotificationType::EventReminder,
                    "Reminder: {$event->title} starts ".strtolower(Carbon::parse($event->starts_at)->diffForHumans()),
                    $event->venue_name,
                    now()->subHours(1),
                    ['event_id' => $event->id]
                ));
            }
        }

        $rows = array_merge($rows, $this->systemRows($adminId, $moved));

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('notifications')->insert($chunk);
        }

        return count($rows);
    }

    /**
     * House-keeping notices — the two system items an inbox can legitimately
     * hold: the council's approval queue, and a member told their own account
     * was restored. NotificationType::System has no producer in the app code
     * yet, so these are also what makes that filter meaningful to look at.
     *
     * @param  array{rejected: ?int, restored: ?int}  $moved
     * @return list<array<string, mixed>>
     */
    private function systemRows(int $adminId, array $moved): array
    {
        $pending = DB::table('users')->where('account_status', AccountStatus::Pending->value)->count();

        $rows = $pending > 0 ? $this->inboxRows(
            [$adminId],
            NotificationType::System,
            'Account approval needed',
            "{$pending} registration(s) are waiting to be reviewed on the Users page.",
            now()->subDays(C::intBetween('eng.sys.pending', 1, 4))->subHours(C::intBetween('eng.sys.hours', 0, 20)),
            []
        ) : [];

        if ($moved['restored'] !== null) {
            $rows = array_merge($rows, $this->inboxRows(
                [(int) $moved['restored']],
                NotificationType::System,
                'Your account has been restored',
                'The council confirmed your membership with the registrar and reactivated your account. Ask the house master to place you back in a house.',
                now()->subHours(C::intBetween('eng.sys.restored', 2, 20)),
                []
            ));
        }

        return $rows;
    }

    /**
     * One row per recipient, with a read receipt that respects the item's age
     * (older news is mostly read; the live pinned item is not).
     *
     * @param  list<int>  $userIds
     * @return list<array<string, mixed>>
     */
    private function inboxRows(array $userIds, NotificationType $type, string $title, ?string $body, Carbon $at, array $links): array
    {
        $rows = [];

        foreach (array_unique($userIds) as $userId) {
            $ageMinutes = max(5, (int) round((now()->timestamp - $at->timestamp) / 60));
            $readChance = (int) min(95, max(4, $ageMinutes / 120));

            // The receipt lands somewhere between delivery and now: never before
            // the item was delivered, never in the future.
            $readAt = $at->copy()->addMinutes(C::intBetween("eng.read.h|{$title}|{$userId}", 5, max(5, $ageMinutes)));

            $rows[] = [
                'user_id' => (int) $userId,
                'type' => $type->value,
                'title' => $title,
                'body' => $body,
                'announcement_id' => $links['announcement_id'] ?? null,
                'event_id' => $links['event_id'] ?? null,
                'scheduled_for' => $at,
                'read_at' => C::chance("eng.read|{$title}|{$userId}", $readChance) ? $readAt : null,
                'created_at' => $at,
            ];
        }

        return $rows;
    }

    private function awardTitle(int $points): string
    {
        return $points > 0
            ? "Your house earned {$points} point".(abs($points) === 1 ? '' : 's')
            : abs($points).' point'.(abs($points) === 1 ? '' : 's').' were deducted from your house';
    }

    /** @return array<string, object> event title => the events row */
    private function eventsByTitle(): array
    {
        $events = [];

        foreach (DB::table('events')->whereIn('title', DemoEventsSeeder::demoTitles())->get() as $event) {
            $events[$event->title] = $event;
        }

        return $events;
    }

    /** @return array<string, int> house name => the officer who signs its points */
    private function signers(array $houseIds, int $adminId): array
    {
        $signers = [];

        foreach (array_keys($houseIds) as $name) {
            $signers[(string) $name] = C::officerId((string) $name, $houseIds) ?? $adminId;
        }

        return $signers;
    }

    /**
     * Notification audiences, computed once. Mirrors
     * NotificationService::audienceIdsForHouse(): the house's active students,
     * its own officer, and every admin — never a request-supplied list.
     *
     * @return array{all: list<int>, house: array<int, list<int>>}
     */
    private function audience(array $houseIds): array
    {
        $all = array_map('intval', DB::table('users')->where('is_active', true)->pluck('id')->all());

        $adminIds = array_map('intval', DB::table('users')
            ->where('is_active', true)
            ->where('role', UserRole::Admin->value)
            ->pluck('id')->all());

        $officers = [];

        foreach (DB::table('users')
            ->where('is_active', true)
            ->where('role', UserRole::HouseOfficer->value)
            ->get(['id', 'officer_house_id']) as $officer) {
            $officers[(int) $officer->officer_house_id][] = (int) $officer->id;
        }

        $students = [];

        $membership = DB::table('users as u')
            ->join('students as s', 's.user_id', '=', 'u.id')
            ->join('house_assignments as ha', 'ha.student_id', '=', 's.id')
            ->whereNull('ha.ended_at')
            ->where('u.is_active', true)
            ->where('s.is_active', true)
            ->get(['u.id', 'ha.house_id']);

        foreach ($membership as $row) {
            $students[(int) $row->house_id][] = (int) $row->id;
        }

        $house = [];

        foreach ($houseIds as $houseId) {
            $house[(int) $houseId] = array_values(array_unique(array_merge(
                $adminIds,
                $officers[(int) $houseId] ?? [],
                $students[(int) $houseId] ?? []
            )));
        }

        return ['all' => $all, 'house' => $house];
    }

    /** Union of several house audiences, then sampled. */
    private function audienceForHouses(array $audience, array $houseIds, int $percent): array
    {
        $merged = [];

        foreach ($houseIds as $houseId) {
            $merged = array_merge($merged, $audience['house'][$houseId] ?? []);
        }

        return $this->subset(array_values(array_unique($merged)), 'eng.houses|'.implode('-', $houseIds), $percent);
    }

    /** Keep roughly $percent of a recipient list (deterministic per user). */
    private function subset(array $ids, string $key, int $percent): array
    {
        if ($percent >= 100) {
            return $ids;
        }

        return array_values(array_filter(
            $ids,
            fn ($id): bool => C::chance("{$key}|{$id}", $percent)
        ));
    }
}
