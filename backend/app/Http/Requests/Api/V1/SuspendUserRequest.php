<?php

namespace App\Http\Requests\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Administrator suspension of an account (POST /api/v1/users/{user}/suspend).
 * Suspension is temporary and reversible by design (D-05): the account keeps
 * its identity, role and history, only its access is withdrawn. A reason is
 * mandatory so the audit trail explains the withdrawal; the account is never
 * deleted.
 */
class SuspendUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('suspend', $this->route('user'));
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
