<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\EventStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates event lifecycle transitions (PATCH /api/v1/events/{event}/status):
 * publish (draft → scheduled), start, complete, cancel. The legal edges are
 * defined by EventStatus::allowedTransitions(); the controller enforces them.
 */
class UpdateEventStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('update', $this->route('event'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(EventStatus::class)],
        ];
    }

    public function targetStatus(): EventStatus
    {
        return EventStatus::from($this->validated()['status']);
    }
}
