<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Password-reset request (POST /api/v1/auth/forgot-password). The response is
 * deliberately generic: it never reveals whether the email is registered.
 */
class ForgotPasswordRequest extends FormRequest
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
            'email' => ['required', 'string', 'email:rfc', 'max:255'],
        ];
    }

    public function email(): string
    {
        return mb_strtolower(trim((string) $this->validated()['email']));
    }
}
