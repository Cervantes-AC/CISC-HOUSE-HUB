<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Every API filter is a single value. Controllers read them as scalars, so
 * `?search[]=a` would otherwise crash (500) or be silently misread.
 */
class RejectArrayQuery
{
    public function handle(Request $request, Closure $next): Response
    {
        foreach ($request->query() as $name => $value) {
            if (is_array($value)) {
                return ApiResponse::validation('One of the values sent is not valid.', [$name => ['This filter takes a single value.']]);
            }
        }

        return $next($request);
    }
}
