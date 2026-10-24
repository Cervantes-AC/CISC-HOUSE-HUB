<?php

namespace App\Models;

use Database\Factories\PointAwardFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Append-only point ledger row (constraints.md §4.6): never edited or
 * deleted — only voided with complete void data (voided_at/voided_by/
 * void_reason, enforced by point_awards_void_complete). The only UPDATE
 * the application performs is the void triple inside PointService.
 */
class PointAward extends Model
{
    /** @use HasFactory<PointAwardFactory> */
    use HasFactory;

    /** The table has no updated_at; awarded_at doubles as the creation stamp. */
    const CREATED_AT = 'awarded_at';

    const UPDATED_AT = null;

    protected $fillable = [
        'house_id',
        'event_id',
        'rule_id',
        'points',
        'remarks',
        'awarded_by',
    ];

    protected function casts(): array
    {
        return [
            'points' => 'integer',
            'awarded_at' => 'datetime',
            'voided_at' => 'datetime',
        ];
    }

    public function house(): BelongsTo
    {
        return $this->belongsTo(House::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function rule(): BelongsTo
    {
        return $this->belongsTo(PointRule::class);
    }

    public function awarder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'awarded_by');
    }

    public function voider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function isVoided(): bool
    {
        return $this->voided_at !== null;
    }
}
