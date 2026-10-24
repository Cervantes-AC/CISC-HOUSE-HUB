<?php

namespace App\Http\Requests\Api\V1;

use App\Models\PointRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Updating a point rule (Module 5). Admin-only; retired rules are
 * deactivated via is_active rather than deleted.
 */
class UpdatePointRuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('update', $this->route('pointRule'));
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        /** @var PointRule $rule */
        $rule = $this->route('pointRule');

        return [
            'name' => ['sometimes', 'string', 'max:120', Rule::unique('point_rules', 'name')->ignore($rule?->id)],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'points' => ['sometimes', 'integer', 'not_in:0'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
