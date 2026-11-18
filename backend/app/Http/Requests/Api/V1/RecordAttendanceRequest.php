<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\EventStatus;
use App\Models\Attendance;
use App\Models\Student;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validates a manual attendance record (POST /api/v1/events/{event}/attendance).
 * The reason is mandatory — it becomes attendance.manual_reason, required by
 * the attendance_manual_needs_officer CHECK (constraints.md §4.4). Officers
 * may only record students of their own house, and only for houses
 * participating in the event; recorded_by always comes from the session.
 */
class RecordAttendanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Parameter policy: AttendancePolicy::record() decides on the event.
        return (bool) $this->user()?->can('record', [Attendance::class, $this->route('event')]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'student_id' => ['required', 'integer', 'exists:students,id'],
            'reason' => ['required', 'string', 'max:300'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v) {
            $event = $this->route('event');
            $student = $this->student();

            if ($student === null) {
                return;
            }

            if ($event->status === EventStatus::Cancelled) {
                $v->errors()->add('student_id', 'Attendance cannot be recorded for a cancelled event.');

                return;
            }

            if (! $student->is_active) {
                $v->errors()->add('student_id', 'The student is inactive.');

                return;
            }

            $houseId = $student->activeAssignment()->first()?->house_id;

            if ($houseId === null) {
                $v->errors()->add('student_id', 'The student has no active house assignment.');

                return;
            }

            if (! $event->houses()->where('house_id', $houseId)->exists()) {
                $v->errors()->add('student_id', "The student's house does not participate in this event.");

                return;
            }

            $actor = $this->user();

            if ($actor->isHouseOfficer() && (int) $houseId !== (int) $actor->officer_house_id) {
                $v->errors()->add('student_id', 'An officer may only record attendance for their own house.');
            }
        });
    }

    public function student(): ?Student
    {
        return Student::find($this->validated()['student_id'] ?? null);
    }

    public function reason(): string
    {
        return (string) $this->validated()['reason'];
    }
}
