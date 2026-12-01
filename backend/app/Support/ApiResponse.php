<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Resources\Json\ResourceCollection;

/**
 * Consistent JSON envelope for every API response.
 *
 * Conventions (docs/backend docu/backend.md §6.3):
 *   - Success (single)      : { "data": { ... } }                       200
 *   - Success (created)     : { "data": { ... } }                       201
 *   - Success (no body)     : {}                                        204
 *   - Success (collection)  : { "data": [ ... ], "meta": { ... } }      200
 *   - Error                 : { "message": "...", "errors": { ... } }   4xx/5xx
 *
 * Controllers should return API Resources and let this class (or Laravel's
 * resource pipeline) shape the envelope, so the format stays uniform.
 */
final class ApiResponse
{
    /** Return a 200 response with a single resource / value under "data". */
    public static function ok(mixed $data = null, string $message = ''): JsonResponse
    {
        return self::respond(200, $data, $message);
    }

    /** Return a 201 "created" response. */
    public static function created(mixed $data = null, string $message = ''): JsonResponse
    {
        return self::respond(201, $data, $message);
    }

    /** Return a 204 response with no body. */
    public static function noContent(): JsonResponse
    {
        return response()->json(null, 204);
    }

    /**
     * Return a paginated collection with "data" plus "meta" paging info.
     */
    public static function paginated(LengthAwarePaginator $paginator, string $message = ''): JsonResponse
    {
        $items = $paginator->getCollection();

        // If the paginator holds resources, resolve them to plain arrays.
        $resolved = $items->map(static fn ($item) => $item instanceof JsonResource
            ? $item->resolve()
            : $item);

        $payload = array_filter([
            'data' => $resolved->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                // Names required by the project guidelines, beside the originals.
                'page' => $paginator->currentPage(),
                'limit' => $paginator->perPage(),
                'total_pages' => $paginator->lastPage(),
            ],
            'message' => $message !== '' ? $message : null,
        ], static fn ($value) => $value !== null);

        return response()->json($payload, 200);
    }

    /** Return an error response. $errors maps field names to message lists. */
    public static function error(string $message, int $status, ?array $errors = null): JsonResponse
    {
        $payload = ['message' => $message];

        if ($errors !== null && $errors !== []) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $status);
    }

    /** 422 validation error with per-field messages. */
    public static function validation(string $message, array $errors): JsonResponse
    {
        return self::error($message, 422, $errors);
    }

    /** 401 unauthenticated. */
    public static function unauthorized(string $message = 'Unauthenticated.'): JsonResponse
    {
        return self::error($message, 401);
    }

    /** 403 forbidden. */
    public static function forbidden(string $message = 'This action is unauthorized.'): JsonResponse
    {
        return self::error($message, 403);
    }

    /** 404 not found. */
    public static function notFound(string $message = 'Resource not found.'): JsonResponse
    {
        return self::error($message, 404);
    }

    /** 409 conflict (e.g. duplicate attendance, conflicting assignment). */
    public static function conflict(string $message, ?array $errors = null): JsonResponse
    {
        return self::error($message, 409, $errors);
    }

    private static function respond(int $status, mixed $data, string $message): JsonResponse
    {
        // API Resources already return the { data: ... } envelope when
        // returned from a controller; unwrap them to their underlying array.
        if ($data instanceof ResourceCollection || $data instanceof JsonResource) {
            return $data->response()->setStatusCode($status);
        }

        $payload = [];

        if ($data !== null) {
            $payload['data'] = $data;
        }

        if ($message !== '') {
            $payload['message'] = $message;
        }

        return response()->json($payload ?: (object) $payload, $status);
    }
}
