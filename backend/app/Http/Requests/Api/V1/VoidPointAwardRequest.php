<?php

namespace App\Http\Requests\Api\V1;

use App\Models\PointAward;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Voiding a ledger row (Module 5). The reversal path required by
 * backend.md §4.5: rows are never edited or deleted, only voided with a
 * mandatory reason — the DB CHECK keeps void data complete.
 */
class VoidPointAwardRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var PointAward $award */
        $award = $this->route('pointAward');

        return (bool) $this->user()?->can('void', $award);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'void_reason' => ['required', 'string', 'max:300'],
        ];
    }

    public function reason(): string
    {
        return (string) $this->input('void_reason');
    }

    public function actor(): User
    {
        /** @var User */
        return $this->user();
    }
}
