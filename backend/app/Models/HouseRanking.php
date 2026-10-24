<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Read-only model over the house_rankings view (migration 000900).
 * Totals derive exclusively from non-voided point_awards rows and ties
 * share a RANK(), so standings are always reproducible from the ledger
 * (constraints.md AC-5) — nothing here is ever written.
 */
class HouseRanking extends Model
{
    public $table = 'house_rankings';

    protected $primaryKey = 'house_id';

    protected $keyType = 'integer';

    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'house_id' => 'integer',
            'total_points' => 'integer',
            'rank' => 'integer',
        ];
    }
}
