import { NextResponse } from "next/server";
import { createClient } from "@/services/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = (searchParams.get("token") ?? "").trim();

  if (token.length < 20) {
    return NextResponse.json({ valid: false, reason: "invalid" });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("peek_workspace_invite", {
    raw_token: token,
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    return NextResponse.json({ valid: false, reason: "invalid" });
  }

  const row = data[0] as {
    valid: boolean;
    email: string | null;
    role: string | null;
    organization_name: string | null;
    expired: boolean;
    accepted: boolean;
  };

  return NextResponse.json({
    valid: Boolean(row.valid),
    email: row.email,
    role: row.role,
    organizationName: row.organization_name,
    expired: Boolean(row.expired),
    accepted: Boolean(row.accepted),
  });
}
