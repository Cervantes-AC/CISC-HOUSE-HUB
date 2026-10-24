<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Marking an inbox row read (Module 9). Own rows only — enforced by the
 * policy in authorize(); un-reading is not part of the approved design.
 */
class MarkNotificationReadRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('markRead', $this->route('notification'));
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function rules(): array
    {
        return [
            'read' => ['required', Rule::in([true, 1, '1', 'true'])],
        ];
    }
}
