<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Announcement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Editing an announcement (Module 9). Publishing/archiving are separate
 * POST endpoints, so this request never touches published_at; author_id
 * and the audit trail are server-owned.
 */
class UpdateAnnouncementRequest extends FormRequest
{
    public function authorize(): bool
    {
        if (! $this->user()->can('update', $this->route('announcement'))) {
            return false;
        }

        // Re-pointing at another house is a fresh creation decision — run
        // it through the same parameter policy (officers: own house only).
        if ($this->has('house_id') && $this->input('house_id') !== null) {
            return $this->user()->can('create', [Announcement::class, (int) $this->input('house_id')]);
        }

        return true;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'body' => ['sometimes', 'required', 'string', 'max:65535'],
            'house_id' => ['sometimes', 'nullable', 'integer', 'exists:houses,id'],
            'is_pinned' => ['sometimes', 'boolean'],
            'expires_at' => ['sometimes', 'nullable', 'date'],
        ];
    }

    /**
     * Keep the app layer aligned with the announcements_expiry CHECK:
     * once published, expiry must still lie in the future of the
     * publication instant.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Announcement $announcement */
            $announcement = $this->route('announcement');
            $expiresAt = $this->input('expires_at');

            if (! $validator->errors()->has('expires_at')
                && $expiresAt !== null && $expiresAt !== '' && $announcement->published_at !== null) {
                if (strtotime((string) $expiresAt) <= $announcement->published_at->getTimestamp()) {
                    $validator->errors()->add('expires_at', 'Expiry must be later than the publication time.');
                }
            }

            // Officers keep their own-house restriction on edits too.
            $actor = $this->user();
            $houseId = $this->has('house_id') ? $this->input('house_id') : $announcement->house_id;

            if (! $actor->isAdmin() && $houseId === null) {
                $validator->errors()->add('house_id', 'Only administrators may manage all-house announcements.');
            }
        });
    }
}
