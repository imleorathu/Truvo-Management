import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { getMyWorkTasks } from "@/modules/my-work/services/my-work.service";

export async function GET() {
  try {
    const ctx = await getWorkspaceContext();
    const tasks = await getMyWorkTasks(ctx);
    return NextResponse.json({ tasks });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load assigned tasks.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
