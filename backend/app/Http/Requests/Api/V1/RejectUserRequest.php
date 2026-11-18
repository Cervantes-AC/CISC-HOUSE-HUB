<?php

namespace App\Http\Requests\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Administrator rejection of a pending registration (POST /api/v1/users/{user}/reject).
 * A reason is mandatory and audited. Rejection deactivates the account — it is
 * never deleted, because eight RESTRICT foreign keys (and history preservation)
 * make deletion a data-loss operation (D-08).
 */
class RejectUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('reject', $this->route('user'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'min:3', 'max:300'],
        ];
    }

    public function reason(): string
    {
        return trim((string) $this->validated()['reason']);
    }

    public function target(): User
    {
        return $this->route('user');
    }
}
