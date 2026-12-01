<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

/**
 * One log line per API request. The query string, headers and body are left out
 * on purpose: they can carry passwords, tokens and personal data.
 */
class LogApiRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        $started = microtime(true);
        $response = $next($request);

        if ($request->is('api/*')) {
            Log::info('api.request', [
                'method' => $request->method(),
                'path' => $request->path(),
                'status' => $response->getStatusCode(),
                'ms' => (int) round((microtime(true) - $started) * 1000),
                'user_id' => $request->user()?->id,
            ]);
        }

        return $response;
    }
}
