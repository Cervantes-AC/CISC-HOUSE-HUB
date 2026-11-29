interface Page<T> {
  data: T[];
  meta: { last_page: number };
}

/** Every row of a paginated list, for dropdowns and rosters that must be complete. */
// shortcut: one request per page and every row in memory; switch to a searchable picker past a few thousand rows.
export async function allPages<T>(load: (page: number) => Promise<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  let lastPage = 1;
  for (let page = 1; page <= lastPage; page += 1) {
    const result = await load(page);
    rows.push(...result.data);
    lastPage = result.meta.last_page;
  }
  return rows;
}
