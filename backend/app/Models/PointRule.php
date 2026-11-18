<?php

namespace App\Models;

use Database\Factories\PointRuleFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An approved rule for awarding points (Module 5, backend.md §4.5).
 * Rules carry a signed points value (CHECK points <> 0) and are
 * deactivated rather than deleted when retired.
 */
class PointRule extends Model
{
    /** @use HasFactory<PointRuleFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'description',
        'points',
        'is_active',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'points' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function awards(): HasMany
    {
        return $this->hasMany(PointAward::class);
    }
}
