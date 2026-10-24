<?php

namespace App\Models;

use Database\Factories\HouseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class House extends Model
{
    /** @use HasFactory<HouseFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'color_hex',
        'motto',
        'description',
    ];

    public function assignments(): HasMany
    {
        return $this->hasMany(HouseAssignment::class);
    }

    public function officers(): HasMany
    {
        return $this->hasMany(User::class, 'officer_house_id');
    }
}
