<?php

namespace App\Enums;

/**
 * Outcome of a QR check-in attempt. Values match the PostgreSQL
 * attempt_result enum; every attempt — accepted or rejected — is stored in
 * attendance_attempts for T1–T5 traceability (constraints.md AC-4).
 */
enum AttemptResult: string
{
    case Accepted = 'accepted';
    case Rejected = 'rejected';
}
