<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Adds `error: {code, message, details}` to every API error. The original
 * `message` and `errors` fields stay, so existing clients keep working.
 */
class AddStandardErrorBody
{
    private const CODES = [
        400 => 'VALIDATION_ERROR',
        401 => 'UNAUTHENTICATED',
        403 => 'FORBIDDEN',
        404 => 'NOT_FOUND',
        405 => 'METHOD_NOT_ALLOWED',
        409 => 'CONFLICT',
        422 => 'VALIDATION_ERROR',
        429 => 'TOO_MANY_REQUESTS',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $status = $response->getStatusCode();

        if ($status < 400 || ! $request->is('api/*') || ! $response instanceof JsonResponse) {
            return $response;
        }

        $body = (array) $response->getData(true);
        $details = [];

        foreach ((array) ($body['errors'] ?? []) as $field => $messages) {
            foreach ((array) $messages as $message) {
                $details[] = ['field' => (string) $field, 'message' => (string) $message];
            }
        }

        $body['error'] = [
            'code' => self::CODES[$status] ?? ($status >= 500 ? 'SERVER_ERROR' : 'ERROR'),
            'message' => (string) ($body['message'] ?? 'Request failed.'),
            'details' => $details,
        ];

        return $response->setData($body);
    }
}
