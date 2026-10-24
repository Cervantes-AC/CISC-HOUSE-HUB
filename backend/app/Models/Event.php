<?php

namespace App\Models;

use App\Enums\EventStatus;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A house event with venue/geofence and rotating-QR configuration
 * (Module 3). qr_secret is server-only and never serialized
 * (constraints.md §5: "the event qr_secret never leaves the backend").
 */
class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    protected $fillable = [
        'title',
        'description',
        'venue_name',
        'venue_latitude',
        'venue_longitude',
        'geofence_radius_m',
        'max_gps_accuracy_m',
        'starts_at',
        'ends_at',
        'checkin_opens_at',
        'checkin_closes_at',
        'status',
        'qr_rotation_secs',
        'created_by',
    ];

    /** The QR signing secret must never leave the backend. */
    protected $hidden = ['qr_secret'];

    protected function casts(): array
    {
        return [
            'status' => EventStatus::class,
            'venue_latitude' => 'decimal:6',
            'venue_longitude' => 'decimal:6',
            'geofence_radius_m' => 'integer',
            'max_gps_accuracy_m' => 'integer',
            'qr_rotation_secs' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'checkin_opens_at' => 'datetime',
            'checkin_closes_at' => 'datetime',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Houses invited to this event (participating, not assigned). */
    public function houses(): BelongsToMany
    {
        return $this->belongsToMany(House::class, 'event_houses', 'event_id', 'house_id');
    }

    public function attendance(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(AttendanceAttempt::class);
    }

    /** Effective check-in window: explicit bounds, else the event itself. */
    public function checkinOpensAt()
    {
        return $this->checkin_opens_at ?? $this->starts_at;
    }

    public function checkinClosesAt()
    {
        return $this->checkin_closes_at ?? $this->ends_at;
    }

    /** Geofence requires all three columns together (constraints.md §4.9). */
    public function hasGeofence(): bool
    {
        return $this->venue_latitude !== null
            && $this->venue_longitude !== null
            && $this->geofence_radius_m !== null;
    }
}
