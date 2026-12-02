import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/services/supabase/server";
import { createAdminClient } from "@/services/supabase/admin";
import { getOptionalWorkspaceContext } from "@/services/supabase/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { getProjectTeamMembers } from "@/modules/projects/services/project.service";

const uuidSchema = z.string().uuid();

/**
 * GET /api/v1/projects/[projectId]/members
 * Returns active project team members for authorized internal workspace users.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    const result = await getProjectTeamMembers(ctx, projectId);
    if (!result.allowed) {
      return NextResponse.json(
        { error: "Project not found or access denied." },
        { status: 404 }
      );
    }
    if (!result.canViewTeam) {
      return NextResponse.json(
        { error: "You do not have permission to view internal project team members." },
        { status: 403 }
      );
    }
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json(
      { members: result.members },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to load project members. Please try again.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/projects/[projectId]/members
 * Adds an authorized organization member to a project.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (!uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
    }
    const supabase = await createClient();

    const { data: project } = await supabase
      .from("projects")
      .select("id, title, manager_id, organization_id")
      .eq("id", projectId)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle();

    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const canManage =
      hasPermission(ctx.permissions, "projects.manage") ||
      project.manager_id === ctx.user.id;
    if (!canManage) {
      return NextResponse.json(
        { error: "You do not have permission to manage project members." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      projectRole?: string;
    };
    const userId = String(body.userId ?? "").trim();
    const projectRole = String(body.projectRole ?? "contributor").trim() || "contributor";

    if (!userId || !uuidSchema.safeParse(userId).success) {
      return NextResponse.json({ error: "Select a valid team member." }, { status: 400 });
    }

    // Verify user belongs to the same organization and is not an external client
    const { data: orgMember } = await supabase
      .from("memberships")
      .select("user_id, role, profiles(full_name, job_title, avatar_url)")
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", userId)
      .maybeSingle();

    if (!orgMember || orgMember.role === "client") {
      return NextResponse.json(
        { error: "Selected user is not an authorized internal team member." },
        { status: 400 }
      );
    }

    const { data: inserted, error } = await supabase
      .from("project_members")
      .upsert(
        {
          organization_id: ctx.organizationId,
          project_id: projectId,
          user_id: userId,
          project_role: projectRole,
          added_by: ctx.user.id,
          status: "active",
        },
        { onConflict: "project_id,user_id" }
      )
      .select("id, user_id, project_role, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const profile = (
      orgMember as unknown as {
        profiles: {
          full_name: string | null;
          job_title: string | null;
          avatar_url: string | null;
        } | null;
      }
    ).profiles;

    let memberEmail: string | null = null;
    try {
      const admin = createAdminClient();
      const { data: userData } = await admin.auth.admin.getUserById(userId);
      memberEmail = userData?.user?.email ?? null;
    } catch {
      // Optional enrichment
    }

    after(async () => {
      try {
        const bgSupabase = await createClient();
        await bgSupabase.from("activity_logs").insert({
          organization_id: ctx.organizationId,
          actor_id: ctx.user.id,
          action: "project.member_added",
          entity_type: "projects",
          entity_id: projectId,
          summary: `Added ${profile?.full_name ?? "team member"} to "${project.title}"`,
        });
      } catch {
        // Non-blocking audit log
      }
    });

    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");

    return NextResponse.json({
      success: true,
      member: {
        id: inserted.id,
        user_id: inserted.user_id,
        project_role: inserted.project_role,
        org_role: orgMember.role,
        email: memberEmail,
        full_name: profile?.full_name ?? "Team member",
        job_title: profile?.job_title ?? null,
        avatar_url: profile?.avatar_url ?? null,
        created_at: inserted.created_at,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add member." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/v1/projects/[projectId]/members?userId=<id>
 * Removes a user's project membership while preserving all historical tasks & audit logs.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    const ctx = await getOptionalWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const supabase = await createClient();

    const { data: project } = await supabase
      .from("projects")
      .select("id, title, manager_id, organization_id")
      .eq("id", projectId)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle();

    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const canManage =
      hasPermission(ctx.permissions, "projects.manage") ||
      project.manager_id === ctx.user.id;
    if (!canManage) {
      return NextResponse.json(
        { error: "You do not have permission to remove project members." },
        { status: 403 }
      );
    }

    const url = new URL(request.url);
    const userId = url.searchParams.get("userId")?.trim() ?? "";
    if (!userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    if (userId === project.manager_id) {
      return NextResponse.json(
        { error: "Reassign the Project Manager before removing them from the project." },
        { status: 400 }
      );
    }

    // Check open tasks so the caller knows if tasks should be reassigned (never delete task history)
    const { count: openTasksCount } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("assignee_id", userId)
      .neq("status", "completed");

    const { error } = await supabase
      .from("project_members")
      .delete()
      .eq("project_id", projectId)
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    after(async () => {
      try {
        const bgSupabase = await createClient();
        await bgSupabase.from("activity_logs").insert({
          organization_id: ctx.organizationId,
          actor_id: ctx.user.id,
          action: "project.member_removed",
          entity_type: "projects",
          entity_id: projectId,
          summary: `Removed a member from "${project.title}" (historical tasks preserved)`,
        });
      } catch {
        // Non-blocking audit log
      }
    });

    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");

    return NextResponse.json({
      success: true,
      removedUserId: userId,
      openTasksRemaining: openTasksCount ?? 0,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove member." },
      { status: 500 }
    );
  }
}
