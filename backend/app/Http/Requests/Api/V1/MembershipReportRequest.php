<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Membership report filters (Module 8, backend.md §4.6/§6.2:
 * "date/house/course filters as permitted"). Read-only query parameters —
 * officers may only ask for their own house (authorize() returns false for
 * foreign house filters, giving a clean 403 instead of silently scoping).
 */
class MembershipReportRequest extends FormRequest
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
            'house_id' => ['nullable', 'integer', 'min:1', 'max:32767', 'exists:houses,id'],
            'course' => ['nullable', 'string', 'max:100'],
            'year_level' => ['nullable', 'integer', 'min:1', 'max:7'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function houseId(): ?int
    {
        $houseId = $this->query('house_id');

        return $houseId === null || $houseId === '' ? null : (int) $houseId;
    }
}
