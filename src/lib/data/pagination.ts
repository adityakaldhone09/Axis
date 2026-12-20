/** Read every page without treating a failed page as an empty result. */
export async function collectPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: unknown;
  }>,
  pageSize = 500,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error("Invalid page size");
  const rows: T[] = [];
  for (let offset = 0; ;) {
    const result = await fetchPage(offset, offset + pageSize - 1);
    if (result.error) throw new Error("Unable to load data page", { cause: result.error });
    if (!result.data) throw new Error("Missing data page");
    rows.push(...result.data);
    if (result.data.length === 0) return rows;
    offset += result.data.length;
  }
}
