<?php

namespace App\Services;

use App\Models\Event;
use Carbon\CarbonImmutable;

/**
 * Rotating QR check-in tokens (the project's enabling technology,
 * constraints.md AC-4). A token is HMAC-SHA256 over "event|window" keyed by
 * the event's server-only qr_secret, where window = epoch / qr_rotation_secs.
 * Tokens are therefore short-lived (they rotate every 10–300 s), derived
 * server-side, and the secret never leaves the backend (constraints.md §5).
 *
 * Acceptance window: the current window plus one rotation of skew (clock
 * drift / scan latency). Older matches within a five-window look-back are
 * reported as expired; anything else is invalid.
 */
class QrTokenService
{
    /** Hex characters taken from the HMAC — 64 bits, plenty for a window token. */
    private const TOKEN_LENGTH = 16;

    /** Rotations accepted beyond the current one (grace for scan latency). */
    private const ACCEPT_SKEW = 1;

    /** Rotations looked back for the expired-vs-invalid distinction. */
    private const EXPIRED_LOOKBACK = 5;

    /** The rotating window number for a moment in time at a given rotation. */
    public function windowFor(int $timestamp, int $rotationSecs): int
    {
        return intdiv($timestamp, $rotationSecs);
    }

    /** Deterministic token value for one event window. */
    public function tokenFor(Event $event, int $window): string
    {
        return substr(
            hash_hmac('sha256', "{$event->id}|{$window}", (string) $event->qr_secret),
            0,
            self::TOKEN_LENGTH,
        );
    }

    /**
     * The currently-displayable token plus its expiry, for the organizer QR
     * screen. Never includes the secret.
     *
     * @return array{token: string, window: int, expires_at: string, rotation_secs: int}
     */
    public function current(Event $event): array
    {
        $now = CarbonImmutable::now();
        $window = $this->windowFor($now->getTimestamp(), $event->qr_rotation_secs);

        return [
            'token' => $this->tokenFor($event, $window),
            'window' => $window,
            'expires_at' => $now
                ->addSeconds($event->qr_rotation_secs - ($now->getTimestamp() % $event->qr_rotation_secs))
                ->toIso8601String(),
            'rotation_secs' => $event->qr_rotation_secs,
        ];
    }

    /**
     * Match a submitted token against recent windows.
     *
     * @return array{state: 'valid'|'expired'|'invalid', ref: ?string}
     *                                                                 ref identifies the redeemed window ("w{index}") so single-use
     *                                                                 redemption can be traced without storing the raw token.
     */
    public function match(Event $event, string $token): array
    {
        $current = $this->windowFor(CarbonImmutable::now()->getTimestamp(), $event->qr_rotation_secs);

        for ($offset = 0; $offset <= self::EXPIRED_LOOKBACK; $offset++) {
            $window = $current - $offset;

            if (! hash_equals($this->tokenFor($event, $window), $token)) {
                continue;
            }

            return $offset <= self::ACCEPT_SKEW
                ? ['state' => 'valid', 'ref' => "w{$window}"]
                : ['state' => 'expired', 'ref' => "w{$window}"];
        }

        return ['state' => 'invalid', 'ref' => null];
    }

    /**
     * Great-circle distance in metres (haversine). Only the derived distance
     * is ever persisted — never a location trail (constraints.md §5).
     */
    public function distanceMeters(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadiusM = 6371000.0;

        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) ** 2;

        return $earthRadiusM * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
