import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/services/supabase/admin";
import { createClient } from "@/services/supabase/server";
import { validateAvatarBuffer } from "@/modules/profile/services/avatar-validation";

const AVATAR_BUCKET = "truvo-files";

/**
 * POST /api/v1/profile/avatar
 * Uploads or replaces the authenticated user's profile picture in private storage,
 * validates real image magic bytes, updates public.profiles atomically, and cleans up old photos.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Select an image file to upload." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateAvatarBuffer(bytes, file.type);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const admin = createAdminClient();

  // Read previous photo key so we can clean it up after the new photo is persisted
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("profile_photo_key")
    .eq("id", user.id)
    .maybeSingle();
  const oldKey = (existingProfile as { profile_photo_key?: string | null } | null)?.profile_photo_key ?? null;

  const objectKey = `avatars/${user.id}/${crypto.randomUUID()}.${validation.ext}`;
  const { error: uploadErr } = await admin.storage
    .from(AVATAR_BUCKET)
    .upload(objectKey, bytes, {
      contentType: validation.mime,
      upsert: false,
      cacheControl: "3600",
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Failed to store profile photo: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  const nowIso = new Date().toISOString();
  const version = Date.now();
  const avatarUrl = `/api/v1/profile/avatar/${user.id}?v=${version}`;

  const { error: dbErr } = await admin
    .from("profiles")
    .update({
      avatar_url: avatarUrl,
      profile_photo_key: objectKey,
      profile_photo_mime_type: validation.mime,
      profile_photo_updated_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", user.id);

  if (dbErr) {
    // Roll back uploaded file so storage never holds orphaned unreferenced images
    await admin.storage.from(AVATAR_BUCKET).remove([objectKey]);
    return NextResponse.json(
      { error: "Failed to save profile photo reference in database." },
      { status: 500 }
    );
  }

  // Clean up previous avatar file if present
  if (oldKey && oldKey !== objectKey) {
    await admin.storage.from(AVATAR_BUCKET).remove([oldKey]);
  }

  revalidatePath("/profile");
  revalidatePath("/team");
  revalidatePath("/users");
  revalidatePath("/dashboard");

  return NextResponse.json({
    ok: true,
    avatarUrl,
    mimeType: validation.mime,
    updatedAt: nowIso,
  });
}

/**
 * DELETE /api/v1/profile/avatar
 * Removes the authenticated user's stored profile photo and resets avatar metadata.
 */
export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("profile_photo_key")
    .eq("id", user.id)
    .maybeSingle();

  const oldKey = (profile as { profile_photo_key?: string | null } | null)?.profile_photo_key ?? null;
  const nowIso = new Date().toISOString();

  const { error: dbErr } = await admin
    .from("profiles")
    .update({
      avatar_url: null,
      profile_photo_key: null,
      profile_photo_mime_type: null,
      profile_photo_updated_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", user.id);

  if (dbErr) {
    return NextResponse.json({ error: "Failed to clear profile photo." }, { status: 500 });
  }

  if (oldKey) {
    await admin.storage.from(AVATAR_BUCKET).remove([oldKey]);
  }

  revalidatePath("/profile");
  revalidatePath("/team");
  revalidatePath("/users");
  revalidatePath("/dashboard");

  return NextResponse.json({ ok: true, avatarUrl: null });
}
