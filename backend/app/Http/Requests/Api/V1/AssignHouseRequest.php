<?php

namespace App\Http\Requests\Api\V1;

use App\Models\HouseAssignment;
use App\Models\Student;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates assigning a student to a house (POST /api/v1/house-assignments).
 * The service decides first-assignment vs. transfer; identity of the actor is
 * taken from the authenticated user, never the payload.
 */
class AssignHouseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('assign', HouseAssignment::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'student_id' => ['required', 'integer', 'exists:students,id'],
            'house_id' => ['required', 'integer', 'exists:houses,id'],
            'reason' => ['nullable', 'string', 'max:300'],
        ];
    }

    public function student(): Student
    {
        return Student::findOrFail($this->validated()['student_id']);
    }

    public function houseId(): int
    {
        return (int) $this->validated()['house_id'];
    }

    public function reason(): ?string
    {
        return $this->validated()['reason'] ?? null;
    }
}
