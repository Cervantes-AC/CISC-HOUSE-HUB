<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\HealthResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Health check endpoint.
 *
 * Confirms the API is up, the database connection works, and reports the
 * configured timezone. Used by the frontend to show connection status and by
 * deployment health checks. Public by design: it exposes only non-sensitive
 * runtime metadata (no credentials, stack traces, or data counts).
 */
class HealthController extends Controller
{
    public function __invoke(Request $request): HealthResource
    {
        $databaseConnected = true;

        try {
            DB::connection()->getPdo();
        } catch (Throwable) {
            $databaseConnected = false;
        }

        return new HealthResource([
            'status' => $databaseConnected ? 'ok' : 'degraded',
            'version' => config('app.version'),
            'application' => config('app.name'),
            'environment' => app()->environment(),
            'php_version' => PHP_VERSION,
            'database' => $databaseConnected ? 'connected' : 'disconnected',
            'time' => now()->toIso8601String(),
            'timezone' => 'Asia/Manila',
        ]);
    }
}
