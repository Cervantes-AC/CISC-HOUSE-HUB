/** One page as openapi-fetch returns it. */
interface PageResult {
  data?: unknown;
  error?: unknown;
}

/**
 * Load every page of a list, for screens that search or export the whole set.
 * Any failed page fails the load: a partial list would look complete.
 */
export async function fetchAllPages<T>(
  load: (page: number) => Promise<PageResult>,
  fallbackMessage: string,
): Promise<T[]> {
  const rows: T[] = [];
  let lastPage = 1;

  for (let page = 1; page <= lastPage; page += 1) {
    const { data, error } = await load(page);
    if (error) throw new Error((error as { message?: string }).message ?? fallbackMessage);

    const body = data as { data?: T[]; meta?: { last_page?: number } } | undefined;
    rows.push(...(body?.data ?? []));
    lastPage = body?.meta?.last_page ?? 1;
  }

  return rows;
}
