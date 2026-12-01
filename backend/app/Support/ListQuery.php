<?php

namespace App\Support;

use Illuminate\Contracts\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** The query parameters every list endpoint shares: page size, sorting and search. */
final class ListQuery
{
    /** `per_page`, or its alias `limit`, kept between 1 and 100. */
    public static function perPage(Request $request, int $default = 25): int
    {
        $value = (int) ($request->query('per_page') ?? $request->query('limit') ?? $default);

        return $value < 1 ? $default : min($value, 100);
    }

    /** `search`, or its alias `q`. */
    public static function search(Request $request): ?string
    {
        $term = $request->query('search') ?? $request->query('q');

        return $term === null || $term === '' ? null : (string) $term;
    }

    /**
     * Apply `sort=column` or `sort=-column` (descending). Without the parameter
     * the endpoint keeps its own default order. Only listed columns are accepted.
     *
     * @param  Builder|Relation  $query
     * @param  list<string>  $allowed
     */
    public static function sort(mixed $query, Request $request, array $allowed): void
    {
        $sort = (string) $request->query('sort', '');

        if ($sort === '') {
            return;
        }

        $column = ltrim($sort, '-');

        if (! in_array($column, $allowed, true)) {
            throw ValidationException::withMessages([
                'sort' => ['Sort by one of: '.implode(', ', $allowed).'.'],
            ])->status(400);
        }

        // The id breaks ties so pages never repeat or skip a row.
        $query->reorder($column, str_starts_with($sort, '-') ? 'desc' : 'asc')->orderBy('id');
    }
}
