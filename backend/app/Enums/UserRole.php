<?php

namespace App\Enums;

/**
 * Application roles. Values match the PostgreSQL user_role enum exactly
 * (constraints.md §3); changing them requires a schema migration.
 */
enum UserRole: string
{
    case Admin = 'admin';
    case HouseOfficer = 'house_officer';
    case Faculty = 'faculty';
    case Student = 'student';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrator',
            self::HouseOfficer => 'House Officer',
            self::Faculty => 'Faculty',
            self::Student => 'Student',
        };
    }

    /**
     * Whether this role may use the mobile app. Mobile is for house officers
     * (show the check-in QR) and students (check in). Administrators and
     * faculty use the web app only.
     */
    public function allowsWeb(): bool
    {
        return match ($this) {
            self::Admin, self::HouseOfficer, self::Faculty => true,
            self::Student => false,
        };
    }

    public function allowsMobile(): bool
    {
        return match ($this) {
            self::HouseOfficer, self::Student => true,
            self::Admin, self::Faculty => false,
        };
    }
}
