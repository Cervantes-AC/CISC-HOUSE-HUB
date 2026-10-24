<?php

namespace App\Models;

use Database\Factories\StudentFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Student extends Model
{
    /** @use HasFactory<StudentFactory> */
    use HasFactory;

    protected $fillable = [
        'student_number',
        'user_id',
        'first_name',
        'middle_name',
        'last_name',
        'course',
        'year_level',
        'is_active',
        'deactivated_at',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'deactivated_at' => 'datetime',
            'year_level' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(HouseAssignment::class);
    }

    /** The student's current house assignment, if any (ended_at IS NULL). */
    public function activeAssignment(): HasMany
    {
        return $this->assignments()->whereNull('ended_at');
    }

    /** The single open assignment as a has-one, for eager loading the house. */
    public function currentHouseAssignment(): HasOne
    {
        return $this->hasOne(HouseAssignment::class)->whereNull('ended_at');
    }

    /** Soft-delete: deactivate now, never hard-delete (constraints.md §4.8). */
    public function deactivate(): void
    {
        $this->forceFill([
            'is_active' => false,
            'deactivated_at' => $this->deactivated_at ?? now(),
        ])->save();
    }

    public function reactivate(): void
    {
        $this->forceFill(['is_active' => true, 'deactivated_at' => null])->save();
    }
}
