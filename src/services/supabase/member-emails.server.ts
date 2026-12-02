import { createAdminClient } from "./admin";

/** Resolve only membership-derived IDs; never serialize the Auth user record. */
export async function resolveMemberDirectory(userIds: readonly string[]) {
  const pending = new Set(userIds);
  const emails = new Map<
    string,
    { email: string; status: "active" | "inactive" }
  >();
  if (!pending.size) return emails;
  const admin = createAdminClient();
  for (let page = 1; pending.size; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 500,
    });
    if (error) throw new Error("Unable to load organization user emails.");
    for (const user of data.users) {
      if (pending.has(user.id)) {
        emails.set(user.id, {
          email: user.email ?? "",
          status:
            user.banned_until && Date.parse(user.banned_until) > Date.now()
              ? "inactive"
              : "active",
        });
        pending.delete(user.id);
      }
    }
    if (data.users.length < 500) break;
  }
  return emails;
}

export async function resolveMemberEmails(userIds: readonly string[]) {
  const directory = await resolveMemberDirectory(userIds);
  return new Map([...directory].map(([id, user]) => [id, user.email]));
}
