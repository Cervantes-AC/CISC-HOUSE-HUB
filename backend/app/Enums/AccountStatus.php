<?php

namespace App\Enums;

/**
 * Account lifecycle status. Values match the PostgreSQL user_account_status
 * enum exactly (audit §8.3); changing them requires a schema migration.
 *
 * `is_active` remains the authoritative login gate this phase — this enum adds
 * the pending / deactivated distinction that a single boolean could not
 * express. `suspended` and `invited` are defined for forward compatibility but
 * are not wired to any transition yet (D-05).
 */
enum AccountStatus: string
{
    case Pending = 'pending';
    case Active = 'active';
    case Suspended = 'suspended';
    case Deactivated = 'deactivated';
    case Invited = 'invited';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pending approval',
            self::Active => 'Active',
            self::Suspended => 'Suspended',
            self::Deactivated => 'Deactivated',
            self::Invited => 'Invited',
        };
    }

    /** Whether an account carrying this status may authenticate. */
    public function allowsLogin(): bool
    {
        return $this === self::Active;
    }
}
