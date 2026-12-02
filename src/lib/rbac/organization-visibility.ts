/** A read scope only: never grants mutation rights or bypasses tenant filters. */
export function hasOrganizationWideOwnerAccess(context: {
  role: string;
  roles?: readonly string[];
}) {
  return context.roles
    ? context.roles.includes("owner")
    : context.role === "owner";
}
