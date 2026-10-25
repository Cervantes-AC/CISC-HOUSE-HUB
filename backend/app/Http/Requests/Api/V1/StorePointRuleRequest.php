<?php

namespace App\Http\Requests\Api\V1;

use App\Models\PointRule;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Creating a point rule (Module 5). Admin-only (PointRulePolicy);
 * rules carry a signed, non-zero point value like the DB CHECK requires.
 */
class StorePointRuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('create', PointRule::class);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        // Mirrors the table constraints (VARCHAR(120) name, INTEGER points with
        // CHECK (points <> 0)), so bad input fails as 422 instead of reaching
        // PostgreSQL and surfacing as a server error.
        return [
            'name' => ['required', 'string', 'max:120', 'unique:point_rules,name'],
            'description' => ['nullable', 'string', 'max:2000'],
            'points' => ['required', 'integer', 'not_in:0'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
