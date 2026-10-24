<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Student;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates updates to a student record (PATCH/PUT /api/v1/students/{student}).
 * Fields are optional; the controller reconciles is_active with deactivated_at
 * so the students_deactivation_consistent CHECK is never violated.
 */
class UpdateStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('update', $this->route('student'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $student = $this->route('student');
        $id = $student instanceof Student ? $student->id : null;

        return [
            'student_number' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('students', 'student_number')->ignore($id)],
            'user_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id', Rule::unique('students', 'user_id')->ignore($id)],
            'first_name' => ['sometimes', 'required', 'string', 'max:80'],
            'middle_name' => ['nullable', 'string', 'max:80'],
            'last_name' => ['sometimes', 'required', 'string', 'max:80'],
            'course' => ['sometimes', 'required', 'string', 'max:100'],
            'year_level' => ['sometimes', 'required', 'integer', 'between:1,6'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
