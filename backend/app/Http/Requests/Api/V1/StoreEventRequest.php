<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validates event creation (POST /api/v1/events). The geofence triple is
 * all-or-nothing (constraints.md §4.9) and the QR secret is generated
 * server-side — never accepted from the client. A house officer may only
 * create events for their own house.
 */
class StoreEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('create', Event::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'venue_name' => ['required', 'string', 'max:200'],
            'venue_latitude' => ['nullable', 'required_with:venue_longitude,geofence_radius_m', 'numeric', 'between:-90,90'],
            'venue_longitude' => ['nullable', 'required_with:venue_latitude,geofence_radius_m', 'numeric', 'between:-180,180'],
            'geofence_radius_m' => ['nullable', 'required_with:venue_latitude,venue_longitude', 'integer', 'between:10,5000'],
            'max_gps_accuracy_m' => ['nullable', 'integer', 'between:1,1000'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'checkin_opens_at' => ['nullable', 'date'],
            'checkin_closes_at' => ['nullable', 'date', 'after:checkin_opens_at', 'required_with:checkin_opens_at'],
            'qr_rotation_secs' => ['nullable', 'integer', 'between:10,300'],
            'house_ids' => ['required', 'array', 'min:1'],
            'house_ids.*' => ['integer', 'distinct', 'exists:houses,id'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v) {
            if ($this->user()->isHouseOfficer()
                && $this->houseIds() !== [(int) $this->user()->officer_house_id]) {
                $v->errors()->add('house_ids', 'A house officer may only create events for their own house.');
            }
        });
    }

    /** @return list<int> */
    public function houseIds(): array
    {
        return array_map('intval', $this->validated()['house_ids'] ?? []);
    }
}
