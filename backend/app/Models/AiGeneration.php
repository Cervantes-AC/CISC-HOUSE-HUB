<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One logged AI summary request (course requirement T4). Rows are only ever inserted. */
class AiGeneration extends Model
{
    public $timestamps = false;

    protected $table = 'ai_generations';

    protected $guarded = [];
}
