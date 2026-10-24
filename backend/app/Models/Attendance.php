<?php

namespace App\Models;

use App\Enums\AttendanceMethod;
use Database\Factories\AttendanceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One accepted attendance record per (event, student) — enforced by the
 * UNIQUE constraint in the database (constraints.md §4.3). Rows are written
 * only through AttendanceService inside a transaction with their audit entry.
 */
class Attendance extends Model
{
    /** @use HasFactory<AttendanceFactory> */
    use HasFactory;

    /** The schema table is the mass noun "attendance", not "attendances". */
    protected $table = 'attendance';

    /** The table has created_at but no updated_at column. */
    public $timestamps = true;

    const UPDATED_AT = null;

    protected $fillable = [
        'event_id',
        'student_id',
        'house_id',
        'method',
        'checked_in_at',
        'distance_m',
        'gps_accuracy_m',
        'recorded_by',
        'manual_reason',
    ];

    protected function casts(): array
    {
        return [
            'method' => AttendanceMethod::class,
            'checked_in_at' => 'datetime',
            'created_at' => 'datetime',
            'distance_m' => 'decimal:1',
            'gps_accuracy_m' => 'decimal:1',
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

    public function house(): BelongsTo
    {
        return $this->belongsTo(House::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
