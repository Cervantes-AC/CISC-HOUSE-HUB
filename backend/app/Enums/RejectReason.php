<?php

namespace App\Enums;

/**
 * Why a QR check-in attempt was rejected. Values match the PostgreSQL
 * reject_reason enum exactly; CHECK attempts_reason_matches_result pairs a
 * rejection with exactly one of these (constraints.md §4, schema §Module 4).
 */
enum RejectReason: string
{
    case InvalidQr = 'invalid_qr';
    case ExpiredQr = 'expired_qr';
    case OutsideGeofence = 'outside_geofence';
    case PoorGpsAccuracy = 'poor_gps_accuracy';
    case HouseNotAllowed = 'house_not_allowed';
    case Duplicate = 'duplicate';
    case EventNotOpen = 'event_not_open';
    case NoHouseAssigned = 'no_house_assigned';
    case NoLocation = 'no_location';
}
