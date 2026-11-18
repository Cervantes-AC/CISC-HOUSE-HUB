<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Administrator account maintenance (PATCH /api/v1/users/{user}): role,
 * activation state and officer house. Password hashes are never accepted here.
 */
class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('update', $this->route('user'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'role' => ['sometimes', Rule::enum(UserRole::class)],
            'is_active' => ['sometimes', 'boolean'],
            'officer_house_id' => ['sometimes', 'nullable', 'integer', 'exists:houses,id'],
        ];
    }

    /** Cross-field rule: a house officer must always carry a house. */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var User $target */
            $target = $this->route('user');
            $role = $this->input('role', $target->role->value);
            $houseId = $this->input('officer_house_id', $target->officer_house_id);

            if ($role === UserRole::HouseOfficer->value && $houseId === null) {
                $validator->errors()->add(
                    'officer_house_id',
                    'A house officer must be assigned to a house.',
                );
            }
        });
    }
}
