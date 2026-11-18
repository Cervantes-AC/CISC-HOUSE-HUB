<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Announcement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Creating an announcement (Module 9, backend.md §4.9). house_id NULL =
 * all houses, which is administrator-only; officers must pin their
 * announcement to their own house (enforced via the parameter policy,
 * the Phase 4/5 pattern). author_id is never client-supplied.
 */
class StoreAnnouncementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', [Announcement::class, $this->houseId()]);
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:65535'],
            'house_id' => ['nullable', 'integer', 'exists:houses,id'],
            'is_pinned' => ['sometimes', 'boolean'],
            'expires_at' => ['nullable', 'date', 'after:now'],
        ];
    }

    /**
     * Officers must pin their announcements to their own house — a null
     * target passes the parameter policy (403 only covers *other* houses)
     * so it is caught here as a validation error instead.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $actor = $this->user();

            if (! $actor->isAdmin() && $this->houseId() === null) {
                $validator->errors()->add('house_id', 'House officers must target their own house.');
            }
        });
    }

    public function houseId(): ?int
    {
        $houseId = $this->input('house_id');

        return $houseId === null || $houseId === '' ? null : (int) $houseId;
    }
}
