<?php

namespace App\Console\Commands;

use App\Models\Event;
use App\Services\QrTokenService;
use Illuminate\Console\Command;

/**
 * Development helper: prints the text a check-in QR code contains for an
 * event, plus its six-digit typed code, and can place the event's venue at a
 * chosen location. Not for production.
 */
class DemoCheckinQr extends Command
{
    protected $signature = 'demo:checkin-qr
        {title? : Event title (default: Welcome Fair)}
        {--lat= : Put the venue at this latitude}
        {--lng= : Put the venue at this longitude}
        {--radius=150 : Geofence radius in metres, used with --lat and --lng}';

    protected $description = 'Print the check-in QR text and short code for an event (development only)';

    public function handle(QrTokenService $qr): int
    {
        $title = $this->argument('title') ?? 'Welcome Fair';
        $event = Event::where('title', $title)->first();

        if (! $event) {
            $this->error("No event titled \"{$title}\".");

            return self::FAILURE;
        }

        if ($this->option('lat') !== null && $this->option('lng') !== null) {
            $event->forceFill([
                'venue_latitude' => (float) $this->option('lat'),
                'venue_longitude' => (float) $this->option('lng'),
                'geofence_radius_m' => (int) $this->option('radius'),
            ]);
        }

        // 300 seconds is the longest rotation allowed, so one code stays usable for minutes.
        $event->forceFill(['qr_rotation_secs' => 300, 'max_gps_accuracy_m' => 100])->save();

        $current = $qr->current($event);

        $this->line("chub:v1:{$event->id}:{$current['token']}");
        $this->line("Short code: {$current['short_code']}");
        $this->comment("Valid until about {$current['expires_at']} (plus one grace window).");

        return self::SUCCESS;
    }
}
