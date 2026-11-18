<?php

namespace App\Enums;

/**
 * How an attendance record was captured. Values match the PostgreSQL
 * attendance_method enum exactly (constraints.md §4.4/§4.5).
 */
enum AttendanceMethod: string
{
    case QrGeofence = 'qr_geofence';
    case Manual = 'manual';
}
