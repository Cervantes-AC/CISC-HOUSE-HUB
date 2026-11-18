<?php

namespace App\Http\Requests\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Explicit member → student-record provisioning (POST /api/v1/users/{user}/link-student-record).
 *
 * A self-registered account is only a `users` row, so it can never be assigned
 * to a house, check in, or earn points until a `students` record is linked by
 * the unique students.user_id (audit finding A-7, decision D-17). This is an
 * audited, validated action — never an implicit auto-create — and a record is
 * only provisioned for an account that does not already have one.
 */
class LinkStudentRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('linkStudentRecord', $this->route('user'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'student_number' => ['required', 'string', 'max:20', Rule::unique('students', 'student_number')],
            'course' => ['required', 'string', 'max:100'],
            'year_level' => ['required', 'integer', 'between:1,6'],
            'first_name' => ['sometimes', 'string', 'max:80'],
            'middle_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['sometimes', 'string', 'max:80'],
        ];
    }

    public function target(): User
    {
        return $this->route('user');
    }

    /**
     * Derive first/last names from the account's full_name when the caller did
     * not supply them, so a member record can be provisioned from data the
     * administrator actually has.
     *
     * @return array{first_name: string, middle_name: ?string, last_name: string}
     */
    public function names(): array
    {
        $firstName = $this->validated()['first_name'] ?? null;
        $lastName = $this->validated()['last_name'] ?? null;

        if ($firstName === null || $lastName === null) {
            $parts = preg_split('/\s+/', trim($this->target()->full_name)) ?: [];
            $firstName ??= array_shift($parts) ?: $this->target()->full_name;
            $lastName ??= ($parts !== [] ? implode(' ', $parts) : $firstName);
        }

        return [
            'first_name' => $firstName,
            'middle_name' => $this->validated()['middle_name'] ?? null,
            'last_name' => $lastName,
        ];
    }
}
