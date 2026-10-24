<?php

namespace App\Http\Requests\Api\V1;

use App\Models\House;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates house updates (PATCH/PUT /api/v1/houses/{house}).
 */
class UpdateHouseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('update', $this->route('house'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $house = $this->route('house');
        $id = $house instanceof House ? $house->id : null;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:30', Rule::unique('houses', 'name')->ignore($id)],
            'color_hex' => ['sometimes', 'required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'motto' => ['nullable', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
