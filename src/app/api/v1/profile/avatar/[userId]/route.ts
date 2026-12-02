import { NextResponse } from "next/server";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";

const AVATAR_BUCKET = "truvo-files";

/**
 * GET /api/v1/profile/avatar/:userId
 * Streams a user's profile picture from private storage ONLY to authenticated users
 * who belong to the same organization (or the user themselves).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const { userId: targetUserId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user: viewer },
  } = await supabase.auth.getUser();

  if (!viewer) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const admin = createAdminClient();

  if (viewer.id !== targetUserId) {
    // Verify viewer and target share at least one organization membership
    const [viewerOrgs, targetOrgs] = await Promise.all([
      admin.from("memberships").select("organization_id").eq("user_id", viewer.id),
      admin.from("memberships").select("organization_id").eq("user_id", targetUserId),
    ]);
    const viewerOrgSet = new Set((viewerOrgs.data ?? []).map((r) => r.organization_id as string));
    const sharesOrg = (targetOrgs.data ?? []).some((r) =>
      viewerOrgSet.has(r.organization_id as string)
    );
    if (!sharesOrg) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("profile_photo_key, profile_photo_mime_type")
    .eq("id", targetUserId)
    .maybeSingle();

  const key = (profile as { profile_photo_key?: string | null } | null)?.profile_photo_key;
  const mime =
    (profile as { profile_photo_mime_type?: string | null } | null)?.profile_photo_mime_type ??
    "image/jpeg";

  if (!key) {
    return new NextResponse("Not found", { status: 404 });
  }

  // Recheck authorization and the current reference before reusing cached bytes.
  const etag = `"${encodeURIComponent(key)}"`;
  const cacheHeaders = { "Cache-Control": "private, no-cache, must-revalidate", "ETag": etag, "Vary": "Cookie" };
  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers: cacheHeaders });
  }

  const { data: blob, error } = await admin.storage.from(AVATAR_BUCKET).download(key);
  if (error || !blob) {
    return new NextResponse("Not found", { status: 404 });
  }

  const buffer = await blob.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mime,
      ...cacheHeaders,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
