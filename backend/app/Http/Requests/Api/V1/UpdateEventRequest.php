<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validates event updates (PATCH /api/v1/events/{event}). Status transitions
 * are a separate endpoint; the QR secret is never client-editable. A house
 * officer may not move an event onto another house.
 */
class UpdateEventRequest extends FormRequest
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
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'description' => ['sometimes', 'nullable', 'string'],
            'venue_name' => ['sometimes', 'required', 'string', 'max:200'],
            'venue_latitude' => ['sometimes', 'nullable', 'required_with:venue_longitude,geofence_radius_m', 'numeric', 'between:-90,90'],
            'venue_longitude' => ['sometimes', 'nullable', 'required_with:venue_latitude,geofence_radius_m', 'numeric', 'between:-180,180'],
            'geofence_radius_m' => ['sometimes', 'nullable', 'required_with:venue_latitude,venue_longitude', 'integer', 'between:10,5000'],
            'max_gps_accuracy_m' => ['sometimes', 'nullable', 'integer', 'between:1,1000'],
            'starts_at' => ['sometimes', 'required', 'date'],
            'ends_at' => ['sometimes', 'required', 'date', 'after:starts_at'],
            'checkin_opens_at' => ['sometimes', 'nullable', 'date'],
            'checkin_closes_at' => ['sometimes', 'nullable', 'date', 'after:checkin_opens_at', 'required_with:checkin_opens_at'],
            'qr_rotation_secs' => ['sometimes', 'nullable', 'integer', 'between:10,300'],
            'house_ids' => ['sometimes', 'required', 'array', 'min:1'],
            'house_ids.*' => ['integer', 'distinct', 'exists:houses,id'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v) {
            $actor = $this->user();

            if ($actor->isHouseOfficer()
                && $this->has('house_ids')
                && $this->houseIds() !== [(int) $actor->officer_house_id]) {
                $v->errors()->add('house_ids', 'A house officer may not move an event to another house.');
            }
        });
    }

    /** @return list<int> */
    public function houseIds(): array
    {
        return array_map('intval', $this->validated()['house_ids'] ?? []);
    }

    public function changesHouses(): bool
    {
        return $this->has('house_ids');
    }
}
