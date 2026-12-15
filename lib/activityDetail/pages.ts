export const SAMPLE_PAGE_SIZE = 1000;

export async function fetchAllPages(
  fetchPage: (from: number, to: number) => Promise<unknown[]>,
  pageSize: number = SAMPLE_PAGE_SIZE,
): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}
