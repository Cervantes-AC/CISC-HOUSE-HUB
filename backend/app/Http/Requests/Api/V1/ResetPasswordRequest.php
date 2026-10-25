<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

/**
 * Completes a password reset with the token issued by the password broker
 * (POST /api/v1/auth/reset-password).
 */
class ResetPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'token' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email:rfc', 'max:255'],
            'password' => [
                'required',
                'string',
                'confirmed',
                Password::min(8)->letters()->numbers(),
            ],
        ];
    }

    public function token(): string
    {
        return (string) $this->validated()['token'];
    }

    public function email(): string
    {
        return mb_strtolower(trim((string) $this->validated()['email']));
    }

    public function password(): string
    {
        return (string) $this->validated()['password'];
    }
}
