<?php

namespace App\Models;

use App\Enums\AttemptResult;
use App\Enums\RejectReason;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Traceability log of every QR check-in attempt, accepted or rejected
 * (the data source for the T5 evaluation, constraints.md AC-4). Rejected
 * attempts are written outside the attendance transaction so they survive
 * the rollback of the mutation they describe. No location trails are kept —
 * only the derived distance/accuracy results (constraints.md §5).
 */
class AttendanceAttempt extends Model
{
    /** The table has created_at but no updated_at column. */
    public $timestamps = true;

    const UPDATED_AT = null;

    protected $fillable = [
        'event_id',
        'student_id',
        'user_id',
        'qr_token_ref',
        'result',
        'reject_reason',
        'distance_m',
        'gps_accuracy_m',
        'response_ms',
        'client_platform',
        'model_version',
    ];

    protected function casts(): array
    {
        return [
            'result' => AttemptResult::class,
            'reject_reason' => RejectReason::class,
            'created_at' => 'datetime',
            'distance_m' => 'decimal:1',
            'gps_accuracy_m' => 'decimal:1',
            'response_ms' => 'integer',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
