<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates credentials for POST /api/v1/login. Identity comes from these
 * server-validated fields only — never from client-supplied ids or roles.
 */
class LoginRequest extends FormRequest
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
            'password' => ['required', 'string', 'min:8', 'max:4096'],
            'device_name' => ['sometimes', 'string', 'max:100'],
        ];
    }

    public function email(): string
    {
        return strtolower(trim((string) $this->validated()['email']));
    }

    public function password(): string
    {
        return $this->validated()['password'];
    }
      public function deviceName(): string
    {
        return trim((string) ($this->validated()['device_name'] ?? 'mobile'));
    }
}
