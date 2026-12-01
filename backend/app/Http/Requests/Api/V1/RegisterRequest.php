<?php

namespace App\Http\Requests\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

/**
 * Self-service registration (POST /api/v1/auth/register).
 *
 * Only full_name/email/password are accepted. Role and activation state are
 * never client-controlled: the controller always creates a `student` account
 * with is_active = false, and an administrator approves it later
 * (privilege-escalation guard, constraints.md §5).
 */
class RegisterRequest extends FormRequest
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
            'full_name' => ['required', 'string', 'min:2', 'max:150'],
            // users.email is uniquely indexed on lower(email), so the check
            // must be case-insensitive to give an accurate validation message.
            'email' => [
                'bail',
                'required',
                'string',
                'email:rfc',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $email = mb_strtolower(trim((string) $value));

                    if (User::whereRaw('lower(email) = ?', [$email])->exists()) {
                        $fail('An account with this email address already exists.');
                    }
                },
            ],
            'password' => [
                'required',
                'string',
                'confirmed',
                Password::min(8)->letters()->numbers(),
            ],
        ];
    }

    public function fullName(): string
    {
        return trim((string) $this->validated()['full_name']);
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
