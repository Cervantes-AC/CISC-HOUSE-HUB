<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Administrator account creation (POST /api/v1/users). No password is accepted
 * (D-10): the new account is created inactive and the administrator triggers a
 * secure broker reset link separately. A house officer target must carry a
 * house (users_officer_has_house CHECK).
 */
class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('create', User::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'full_name' => ['required', 'string', 'min:2', 'max:150'],
            'email' => [
                'bail',
                'required',
                'string',
                'email:rfc',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (User::whereRaw('lower(email) = ?', [mb_strtolower(trim((string) $value))])->exists()) {
                        $fail('An account with this email address already exists.');
                    }
                },
            ],
            'role' => ['required', Rule::enum(UserRole::class)],
            'officer_house_id' => ['nullable', 'integer', 'exists:houses,id'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($this->input('role') === UserRole::HouseOfficer->value && $this->input('officer_house_id') === null) {
                $validator->errors()->add('officer_house_id', 'A house officer must be assigned to a house.');
            }
        });
    }

    public function email(): string
    {
        return mb_strtolower(trim((string) $this->validated()['email']));
    }

    public function fullName(): string
    {
        return trim((string) $this->validated()['full_name']);
    }
}
