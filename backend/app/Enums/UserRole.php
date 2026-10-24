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
}
