import { hasOrganizationWideOwnerAccess } from "@/lib/rbac/organization-visibility";

type ReadResponse = {
  data: unknown[] | null;
  error: { message: string } | null;
};
type PagedRead = PromiseLike<ReadResponse> & {
  range(from: number, to: number): PagedRead;
  order(column: string, options?: { ascending?: boolean }): PagedRead;
};

/** Keep the caller's tenant/RLS predicates. Only Owners traverse the complete result. */
export async function readOrganizationRows<Q extends PagedRead>(
  context: { role: string; roles?: readonly string[] },
  query: Q,
  uniqueKey = "id",
): Promise<Awaited<Q>> {
  if (!hasOrganizationWideOwnerAccess(context))
    return (await query) as Awaited<Q>;
  // Existing sort is retained; the unique key resolves ties between page boundaries.
  const ordered = query.order(uniqueKey, { ascending: true });
  const data: unknown[] = [];
  const pageSize = 500;
  for (let offset = 0; ;) {
    const result = await ordered.range(offset, offset + pageSize - 1);
    if (result.error)
      throw new Error(
        `Unable to load complete organization data: ${result.error.message}`,
      );
    const page = result.data ?? [];
    data.push(...page);
    if (!page.length) return { ...result, data } as Awaited<Q>;
    // Advance by actual rows: PostgREST may enforce a smaller server-side page cap.
    offset += page.length;
  }
}
