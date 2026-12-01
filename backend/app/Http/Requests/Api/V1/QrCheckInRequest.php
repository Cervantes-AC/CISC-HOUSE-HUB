<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Attendance;
use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates a QR check-in submission (POST /api/v1/attendance/verify). Only
 * syntactic checks live here; token freshness, geofence distance, GPS
 * accuracy, eligibility and duplication are decided server-side by
 * AttendanceService (never trust client-computed results).
 */
class QrCheckInRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('checkIn', Attendance::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'event_id' => ['required', 'integer', 'exists:events,id'],
            'token' => ['required', 'string', 'min:6', 'max:64', 'regex:/^[0-9a-fA-F]+$/'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'gps_accuracy' => ['nullable', 'numeric', 'between:0,1000'],
        ];
    }

    public function event(): Event
    {
        return Event::findOrFail($this->validated()['event_id']);
    }

    public function token(): string
    {
        return (string) $this->validated()['token'];
    }

    public function latitude(): ?float
    {
        return $this->validated()['latitude'] ?? null;
    }

    public function longitude(): ?float
    {
        return $this->validated()['longitude'] ?? null;
    }

    public function gpsAccuracy(): ?float
    {
        return $this->validated()['gps_accuracy'] ?? null;
    }
}
