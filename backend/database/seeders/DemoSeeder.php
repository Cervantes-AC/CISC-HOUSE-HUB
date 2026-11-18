<?php

namespace Database\Seeders;

use Database\Seeders\Demo\DemoAttendanceSeeder;
use Database\Seeders\Demo\DemoAuditTrailSeeder;
use Database\Seeders\Demo\DemoEngagementSeeder;
use Database\Seeders\Demo\DemoEventsSeeder;
use Database\Seeders\Demo\DemoPeopleSeeder;
use Illuminate\Database\Seeder;

/**
 * The demo (mock data) dataset: enough believable history behind every screen
 * that the project can be reviewed without anyone inventing rows by hand.
 *
 * Opt-in on purpose — DatabaseSeeder never calls this, so a normal
 * `php artisan db:seed` still only lays down reference data. Run it with:
 *
 *   php artisan db:seed --class=DemoSeeder
 *
 * Order matters and is the dependency chain itself: houses and the bootstrap
 * admin first (everything else resolves an actor and a house id), then people,
 * then the calendar, then who attended what, then the points/announcements
 * layered on top of that attendance, and the audit trail last because it is
 * derived from the state the other seeders leave behind.
 *
 * Every seeder in the chain is idempotent, so a second run leaves the people,
 * events, attendance, points and announcements intact instead of doubling them.
 * The audit trail is the one family that cannot be: it is append-only, and its
 * entries are keyed on row ids that a re-seed hands out afresh, so re-running
 * this seeder on a database it already filled appends a second, stale set of
 * entries. Run it against a fresh database — `php artisan migrate:fresh --seed`
 * followed by this — rather than repeatedly over the same one.
 *
 * Model events are deliberately left switched on: the User model's saving hook
 * is what keeps `is_active` in step with `account_status`, and the demo drives
 * lifecycle moves through it.
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            $this->command?->error('DemoSeeder is refused in production: it writes shared demo credentials.');

            return;
        }

        $this->call(HouseSeeder::class);
        $this->call(AdminSeeder::class);
        $this->call(DemoPeopleSeeder::class);
        $this->call(DemoEventsSeeder::class);
        $this->call(DemoAttendanceSeeder::class);
        $this->call(DemoEngagementSeeder::class);
        $this->call(DemoAuditTrailSeeder::class);

        $this->command?->info('Demo data ready. Sign in with any seeded account using the password "password".');
    }
}
