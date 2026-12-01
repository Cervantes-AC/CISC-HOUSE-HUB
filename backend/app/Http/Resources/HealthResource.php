<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property-read string $status
 * @property-read string $version
 * @property-read string $application
 * @property-read string $environment
 * @property-read string $php_version
 * @property-read string $database
 * @property-read string $time
 * @property-read string $timezone
 */
class HealthResource extends JsonResource
{
    /**
     * Transform the resource into a JSON array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'status' => $this['status'],
            'version' => $this['version'],
            'application' => $this['application'],
            'environment' => $this['environment'],
            'php_version' => $this['php_version'],
            'database' => $this['database'],
            // ISO-8601 instant; the client renders it in Asia/Manila.
            'time' => $this['time'],
            'timezone' => $this['timezone'],
        ];
    }
}
