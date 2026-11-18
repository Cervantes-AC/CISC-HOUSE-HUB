<?php

namespace Database\Seeders\Demo;

use App\Enums\EventStatus;
use App\Models\Event;
use Database\Seeders\Demo\DemoContext as C;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * A house event calendar that reaches every lifecycle status, so the Events
 * page, the dashboard "upcoming" rail, the check-in screen and the attendance
 * reports all have something to show.
 *
 * Geofenced QR events carry a venue and radius (the project's enabling
 * technology); non-geofenced gatherings leave the three venue columns null as
 * a set, satisfying events_geofence_complete. qr_secret is generated per event
 * exactly as EventController does and is never serialized.
 */
class DemoEventsSeeder extends Seeder
{
    /** Sentinel for "every house is invited" in a calendar spec. */
    private const ALL = 'all';

    /** Named venues with a campus coordinate (Cebu City). */
    private const VENUES = [
        'quad' => ['CISC Main Quad', 10.307610, 123.893001],
        'gym' => ['University Gymnasium', 10.307120, 123.892450],
        'hall' => ['Mabini Learning Commons', 10.308010, 123.893602],
        'court' => ['Rizal Covered Court', 10.306880, 123.892980],
        'lab' => ['Computer Laboratory 3', 10.307745, 123.893215],
    ];

    public function run(): void
    {
        $adminId = C::adminId();
        $houseIds = C::houseIds();

        if ($adminId === null || $houseIds === []) {
            $this->command?->error('DemoEventsSeeder needs an admin and the houses (run DemoPeopleSeeder first).');

            return;
        }

        $allHouses = array_values($houseIds);

        foreach (self::calendar() as $spec) {
            $this->seedEvent($spec, $adminId, $allHouses);
        }

        $this->command?->info(sprintf('  DemoEventsSeeder: %d events.', DB::table('events')->count()));
    }

    /**
     * Titles of the demo calendar. The attendance and engagement seeders scope
     * their own writes (and their cleanup) to these events, so a re-run never
     * touches an event somebody created by hand.
     *
     * @return list<string>
     */
    public static function demoTitles(): array
    {
        return array_column(self::calendar(), 'title');
    }

    /**
     * The calendar, expressed relative to today so the "ongoing" event is
     * genuinely live whenever the seed runs. Static because it is also the
     * demo dataset's table of contents.
     *
     * @return list<array<string, mixed>>
     */
    public static function calendar(): array
    {
        return [
            // Completed inter-house fixtures with geofenced check-in. These
            // carry the attendance history the reports summarise.
            ['title' => 'House Olympics — Opening Ceremony', 'status' => EventStatus::Completed, 'start' => -42, 'dur' => 3, 'venue' => 'quad', 'radius' => 120, 'houses' => self::ALL, 'rotate' => 30],
            ['title' => 'Inter-house Basketball: Java vs Perl', 'status' => EventStatus::Completed, 'start' => -28, 'dur' => 2, 'venue' => 'court', 'radius' => 80, 'houses' => null, 'rotate' => 30],
            ['title' => 'Perl Coding Sprint', 'status' => EventStatus::Completed, 'start' => -21, 'dur' => 4, 'venue' => 'lab', 'radius' => 40, 'houses' => null, 'rotate' => 60],
            ['title' => 'House Choir Showcase', 'status' => EventStatus::Completed, 'start' => -9, 'dur' => 2, 'venue' => 'hall', 'radius' => 90, 'houses' => self::ALL, 'rotate' => 30],
            ['title' => 'Community Blood Drive', 'status' => EventStatus::Completed, 'start' => -3, 'dur' => 5, 'venue' => 'quad', 'radius' => 150, 'houses' => null, 'rotate' => 45],

            // Live right now: started an hour ago, ends in two hours, check-in
            // open — the QR screen and scan flow can be exercised immediately.
            ['title' => 'Inter-house Quiz Bowl (Live)', 'status' => EventStatus::Ongoing, 'live' => true, 'dur' => 3, 'venue' => 'hall', 'radius' => 60, 'houses' => self::ALL, 'rotate' => 30],

            // Scheduled ahead: appear on the dashboard rail and the Events list.
            ['title' => 'House Captains Briefing', 'status' => EventStatus::Scheduled, 'soon' => 18, 'dur' => 1, 'venue' => 'hall', 'radius' => 45, 'houses' => self::ALL, 'rotate' => 30],
            ['title' => 'Founders’ Day Parade', 'status' => EventStatus::Scheduled, 'start' => 6, 'dur' => 4, 'venue' => 'quad', 'radius' => 200, 'houses' => self::ALL, 'rotate' => 30],
            ['title' => 'Python Hackathon', 'status' => EventStatus::Scheduled, 'start' => 13, 'dur' => 8, 'venue' => 'lab', 'radius' => 35, 'houses' => null, 'rotate' => 60],
            ['title' => 'Inter-house Volleyball Tryouts', 'status' => EventStatus::Scheduled, 'start' => 20, 'dur' => 3, 'venue' => 'court', 'radius' => 80, 'houses' => null, 'rotate' => 30],

            // Draft (admin/creator-only visibility) and a cancelled event.
            ['title' => 'Year-end House Assembly (draft)', 'status' => EventStatus::Draft, 'start' => 34, 'dur' => 2, 'venue' => 'hall', 'radius' => null, 'houses' => self::ALL, 'rotate' => 30],
            ['title' => 'Rain-postponed Field Day', 'status' => EventStatus::Cancelled, 'start' => -14, 'dur' => 5, 'venue' => 'quad', 'radius' => 150, 'houses' => self::ALL, 'rotate' => 30],
        ];
    }

    private function seedEvent(array $spec, int $adminId, array $allHouses): void
    {
        [$venueName, $lat, $lon] = self::VENUES[$spec['venue']];

        if (! empty($spec['live'])) {
            // A genuinely in-progress event: started an hour ago, ends two
            // hours from now, check-in window straddles the current instant so
            // the rotating QR can be scanned during the demo.
            $startsAt = now()->subHour();
            $endsAt = now()->addHours(2);
            $checkinOpens = now()->subHour();
            $checkinCloses = $endsAt->copy();
        } elseif (isset($spec['soon'])) {
            // Starts inside the reminder command's 24 hour look-ahead window,
            // so php artisan notifications:event-reminders has a real target.
            $startsAt = now()->addHours((int) $spec['soon']);
            $endsAt = $startsAt->copy()->addHours($spec['dur']);
            $checkinOpens = $startsAt->copy()->subMinutes(30);
            $checkinCloses = $endsAt->copy();
        } else {
            $startsAt = now()->addDays($spec['start'])->setTime(9, 0);
            $endsAt = $startsAt->copy()->addHours($spec['dur']);
            // Check-in opens 30 minutes before start and runs through the first
            // half, so past events' attendance stays within a believable window.
            $checkinOpens = $startsAt->copy()->subMinutes(30);
            $checkinCloses = $startsAt->copy()->addHours(max(1, intdiv($spec['dur'], 2)));
        }

        $geofenced = $spec['radius'] !== null;

        // self::ALL = every house is invited; null = derived from the title (a
        // single-house fixture invites only the houses named there).
        $houseIds = match (true) {
            $spec['houses'] === self::ALL => $allHouses,
            $spec['houses'] === null => $this->housesForTitle($spec['title'], $allHouses),
            default => $spec['houses'],
        };

        $attributes = [
            'title' => $spec['title'],
            'description' => $this->description($spec['title']),
            'venue_name' => $venueName,
            'venue_latitude' => $geofenced ? $lat : null,
            'venue_longitude' => $geofenced ? $lon : null,
            'geofence_radius_m' => $geofenced ? $spec['radius'] : null,
            // Column is NOT NULL with a CHECK (>0); a non-geofenced event still
            // carries the default accuracy threshold.
            'max_gps_accuracy_m' => 50,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'checkin_opens_at' => $checkinOpens,
            'checkin_closes_at' => $checkinCloses,
            'status' => $spec['status']->value,
            'qr_rotation_secs' => $spec['rotate'],
            'created_by' => $adminId,
        ];

        $event = Event::firstOrNew(['title' => $spec['title']]);
        $isNew = ! $event->exists;
        $event->fill($attributes);

        if ($isNew) {
            $event->forceFill(['qr_secret' => bin2hex(random_bytes(32))]);
        }

        $event->save();

        if ($isNew) {
            // A back-dated creation stamp keeps the calendar honest: a fixture
            // that finished six weeks ago cannot have been created minutes ago.
            // It is also clamped into the past, because an event scheduled for
            // next week may still be further ahead than its own lead time.
            $createdAt = $startsAt->copy()
                ->subDays(C::intBetween("event.created|{$spec['title']}", 3, 21))
                ->subMinutes(C::intBetween("event.created.min|{$spec['title']}", 0, 600));

            if ($createdAt->greaterThan(now())) {
                $createdAt = now()->subDays(C::intBetween("event.created.recent|{$spec['title']}", 1, 5));
            }

            DB::table('events')->where('id', $event->id)->update(['created_at' => $createdAt]);
        }

        $event->houses()->sync($houseIds);
    }

    /**
     * Single-house fixtures invite only the houses named in their title (a
     * "Java vs Perl" pairing invites both); everything else is all-houses.
     *
     * @return list<int>
     */
    private function housesForTitle(string $title, array $allHouses): array
    {
        preg_match_all('/Java|Python|Perl/', $title, $matches);

        if ($matches[0] === []) {
            return $allHouses;
        }

        $byName = C::houseIds();

        return array_values(array_unique(array_map(fn (string $n) => $byName[$n], $matches[0])));
    }

    private function description(string $title): string
    {
        return match (true) {
            str_contains($title, 'Olympics') => 'The opening ceremony kicks off the inter-house games. All three houses march onto the Main Quad.',
            str_contains($title, 'Basketball') => 'Conference game. Players and supporters check in inside the covered court geofence.',
            str_contains($title, 'Coding Sprint') => 'Perl house internal programming relay. Geofence is tight to the computer laboratory.',
            str_contains($title, 'Choir') => 'Each house performs; the audience section rotates through the QR every 30 seconds.',
            str_contains($title, 'Blood Drive') => 'Community service drive in partnership with the local chapter. Participation earns house points.',
            str_contains($title, 'Quiz Bowl') => 'Live inter-house quiz bowl. This event is happening now — scan the displayed QR to check in.',
            str_contains($title, 'Hackathon') => 'Python house 8-hour build sprint in the computer laboratory.',
            str_contains($title, 'Parade') => 'Founders’ Day house parade around the campus quad.',
            str_contains($title, 'Briefing') => 'House captains meet the council to go over the week’s fixtures and check-in logistics.',
            str_contains($title, 'Volleyball') => 'Tryouts for the inter-house volleyball rosters.',
            str_contains($title, 'Assembly') => 'Draft: end-of-year house assembly. Not published yet.',
            str_contains($title, 'Field Day') => 'Cancelled due to inclement weather; venue and geofence retained for the record.',
            default => 'Inter-house activity.',
        };
    }
}
