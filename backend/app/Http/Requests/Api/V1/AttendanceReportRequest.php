<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\AttendanceMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Attendance report filters (Module 8). Non-functional requirement
 * (backend.md §9): reports are bounded by date range — no unbounded
 * full-table aggregation. Default window is the last 30 days; explicit
 * windows may not exceed 365 days. Officers may only report their own
 * house (authorize() → 403 for foreign house filters).
 */
class AttendanceReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        if (! $this->user()->can('viewReports')) {
            return false;
        }

        $actor = $this->user();
        $houseId = $this->query('house_id');

        return ! ($actor->isHouseOfficer() && ! $actor->isAdmin()
            && $houseId !== null && (int) $houseId !== (int) $actor->officer_house_id);
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function rules(): array
    {
        return [
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'house_id' => ['nullable', 'integer', 'min:1', 'max:32767', 'exists:houses,id'],
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'method' => ['nullable', Rule::in(array_column(AttendanceMethod::cases(), 'value'))],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            // An unreadable date already has its error; parsing it here would crash.
            if ($validator->errors()->hasAny(['from', 'to'])) {
                return;
            }

            $from = $this->rangeStart();
            $to = $this->rangeEnd();

            if ($from->greaterThan($to)) {
                $validator->errors()->add('from', 'The start date must be on or before the end date.');
            } elseif ($from->addDays(365)->lessThan($to)) {
                $validator->errors()->add('to', 'Report windows are bounded to 365 days.');
            }
        });
    }

    public function rangeStart(): Carbon
    {
        return $this->filled('from') ? $this->parse('from') : now()->subDays(30);
    }

    public function rangeEnd(): Carbon
    {
        return $this->filled('to') ? $this->parse('to')->endOfDay() : now();
    }

    public function houseId(): ?int
    {
        $houseId = $this->query('house_id');

        return $houseId === null || $houseId === '' ? null : (int) $houseId;
    }

    public function eventId(): ?int
    {
        $eventId = $this->query('event_id');

        return $eventId === null || $eventId === '' ? null : (int) $eventId;
    }

    private function parse(string $key): Carbon
    {
        return Carbon::parse((string) $this->query($key), 'UTC')->startOfDay();
    }
}
