"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { after } from "next/server";
import { createClient } from "@/services/supabase/server";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { modules } from "@/config/modules";
import { hasPermission, type Permission } from "@/lib/rbac/permissions";
import { runAutomations } from "@/services/integrations/automation.service";
import { assertOptionalHttpUrl } from "@/utils/url";
import type { WorkspaceContext } from "@/types";

const MANAGER_ROLES = ["owner", "admin", "department_manager", "project_manager"];
const FINANCE_ROLES = ["owner", "admin", "finance_manager"];
const ADMIN_ROLES = ["owner", "admin"];

function assertPermission(
  ctx: WorkspaceContext,
  permission: Permission,
  message?: string
) {
  if (!hasPermission(ctx.permissions, permission)) {
    throw new Error(message ?? `You do not have permission (${permission}) for this action.`);
  }
}

async function scheduleAutomations(
  organizationId: string,
  actorId: string,
  event: string,
  payload: Record<string, unknown>
) {
  const run = async () => {
    try {
      const bgSupabase = await createClient();
      await runAutomations(bgSupabase, organizationId, actorId, event, payload);
    } catch {
      // Never block or fail a primary user mutation if background automations error
    }
  };
  try {
    after(run);
  } catch {
    await run();
  }
}
const VALID_WORKSPACE_ROLES = [
  "owner",
  "admin",
  "project_manager",
  "department_manager",
  "account_manager",
  "finance_manager",
  "member",
  "freelancer",
  "client",
];

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function optStr(formData: FormData, key: string): string | null {
  const v = str(formData, key);
  return v ? v : null;
}

function optNum(formData: FormData, key: string): number | null {
  const v = str(formData, key);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function logActivity(
  organizationId: string,
  actorId: string,
  action: string,
  entityType: string,
  summary: string,
  entityId?: string | null
) {
  const write = async () => {
    try {
      const supabase = await createClient();
      await supabase.from("activity_logs").insert({
        organization_id: organizationId,
        actor_id: actorId,
        action,
        entity_type: entityType,
        entity_id: entityId ?? null,
        summary,
      });
    } catch {
      // Never fail a primary user mutation if background audit logging errors
    }
  };

  try {
    after(write);
  } catch {
    // Fallback when invoked outside Next.js request context (e.g., unit tests)
    await write();
  }
}

// ==========================================
// Auth & Notifications
// ==========================================
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function markAllNotificationsRead() {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .is("read_at", null);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

// ==========================================
// Generic Module Fallback CRUD
// ==========================================
export async function createRecord(section: string, formData: FormData) {
  const config = modules[section];
  if (!config || config.readOnly || !config.fields.length) {
    throw new Error("This module does not support creating records.");
  }
  const ctx = await getWorkspaceContext();
  if (ctx.role === "client") {
    throw new Error("Clients cannot create internal workspace records.");
  }
  if (section === "brand-assets") {
    assertPermission(ctx, "creative.view", "You do not have permission to create brand assets.");
  }
  const supabase = await createClient();
  const row: Record<string, unknown> = { organization_id: ctx.organizationId };
  for (const field of config.fields) {
    const raw = formData.get(field.name);
    if (field.type === "checkbox") {
      row[field.name] = raw === "on";
      continue;
    }
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) {
      if (field.required) throw new Error(`${field.label} is required.`);
      continue;
    }
    if (field.type === "number") {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new Error(`${field.label} must be a number.`);
      row[field.name] = parsed;
    } else if (field.type === "url") {
      row[field.name] = assertOptionalHttpUrl(value, field.label);
    } else {
      row[field.name] = value;
    }
  }
  if (section === "brand-assets") row.created_by = ctx.user.id;
  const { error } = await supabase.from(config.table).insert(row);
  if (error) throw new Error(error.message);
  await logActivity(
    ctx.organizationId,
    ctx.user.id,
    `created_${section.replaceAll("-", "_")}`,
    config.table,
    `Created a record in ${config.title}`
  );
  revalidatePath(`/${section}`);
  revalidatePath("/dashboard");
}

// ==========================================
// Clients CRM
// ==========================================
export async function createClientRecord(formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "clients.manage", "You do not have permission to create clients.");
  const supabase = await createClient();
  const name = str(formData, "name");
  if (!name) throw new Error("Client name is required.");

  const { data, error } = await supabase
    .from("clients")
    .insert({
      organization_id: ctx.organizationId,
      name,
      company: optStr(formData, "company"),
      email: optStr(formData, "email"),
      phone: optStr(formData, "phone"),
      industry: optStr(formData, "industry"),
      address: optStr(formData, "address"),
      logo_url: assertOptionalHttpUrl(optStr(formData, "logo_url"), "Logo URL"),
      status: str(formData, "status") || "lead",
      account_manager_id: optStr(formData, "account_manager_id"),
      contract_value: optNum(formData, "contract_value"),
      contract_start: optStr(formData, "contract_start"),
      contract_end: optStr(formData, "contract_end"),
      notes: optStr(formData, "notes"),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "client.created", "clients", `Added client ${name}`, data.id);
  revalidatePath("/clients");
  revalidatePath("/dashboard");
}

export async function updateClientRecord(clientId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "clients.manage", "You do not have permission to update clients.");
  const supabase = await createClient();
  const name = str(formData, "name");
  if (!name) throw new Error("Client name is required.");
  const { error } = await supabase
    .from("clients")
    .update({
      name,
      company: optStr(formData, "company"),
      email: optStr(formData, "email"),
      phone: optStr(formData, "phone"),
      industry: optStr(formData, "industry"),
      address: optStr(formData, "address"),
      status: str(formData, "status") || "active",
      account_manager_id: optStr(formData, "account_manager_id"),
      contract_value: optNum(formData, "contract_value"),
      contract_start: optStr(formData, "contract_start"),
      contract_end: optStr(formData, "contract_end"),
      notes: optStr(formData, "notes"),
    })
    .eq("id", clientId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "client.updated", "clients", `Updated client ${name}`, clientId);
  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);
}

export async function deleteClientRecord(clientId: string) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "clients.manage", "You do not have permission to delete clients.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", clientId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "client.deleted", "clients", "Deleted a client record", clientId);
  revalidatePath("/clients");
  revalidatePath("/dashboard");
}

export async function addClientContact(clientId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "clients.manage", "You do not have permission to add client contacts.");
  const supabase = await createClient();
  const name = str(formData, "name");
  if (!name) throw new Error("Contact name is required.");
  const { error } = await supabase.from("client_contacts").insert({
    organization_id: ctx.organizationId,
    client_id: clientId,
    name,
    role: optStr(formData, "role"),
    email: optStr(formData, "email"),
    phone: optStr(formData, "phone"),
    is_primary: formData.get("is_primary") === "on",
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/clients/${clientId}`);
}

export async function addClientService(clientId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "clients.manage", "You do not have permission to add client services.");
  const supabase = await createClient();
  const name = str(formData, "name");
  if (!name) throw new Error("Service name is required.");
  const { error } = await supabase.from("client_services").insert({
    organization_id: ctx.organizationId,
    client_id: clientId,
    name,
    description: optStr(formData, "description"),
    billing_type: str(formData, "billing_type") || "retainer",
    monthly_fee: optNum(formData, "monthly_fee") ?? 0,
    currency: str(formData, "currency") || "LKR",
    status: str(formData, "status") || "active",
    start_date: optStr(formData, "start_date"),
    end_date: optStr(formData, "end_date"),
    renewal_date: optStr(formData, "renewal_date"),
    deliverables_summary: optStr(formData, "deliverables_summary"),
    additional_charges: optNum(formData, "additional_charges") ?? 0,
  });
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "service.created", "client_services", `Added service/retainer "${name}"`);
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/retainers");
}

export async function addClientCommunication(clientId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "clients.view", "You do not have permission to log client communication.");
  if (ctx.role === "client") throw new Error("Forbidden.");
  const supabase = await createClient();
  const subject = str(formData, "subject");
  const summary = str(formData, "summary");
  if (!subject || !summary) throw new Error("Subject and summary are required.");
  const { error } = await supabase.from("client_communications").insert({
    organization_id: ctx.organizationId,
    client_id: clientId,
    channel: str(formData, "channel") || "email",
    subject,
    summary,
    logged_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/clients/${clientId}`);
}

// ==========================================
// Projects & Milestones & Templates
// ==========================================
export async function createProject(formData: FormData) {
  const ctx = await getWorkspaceContext();
  if (!ctx.permissions.includes("projects.create")) {
    throw new Error("You do not have permission to create projects.");
  }
  const supabase = await createClient();
  const title = str(formData, "title");
  if (!title) throw new Error("Project title is required.");

  const managerId = optStr(formData, "manager_id") ?? ctx.user.id;
  const requestedMemberIds = Array.from(
    new Set(
      formData
        .getAll("member_ids")
        .map((v) => String(v).trim())
        .filter(Boolean)
    )
  );

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(managerId)) {
    throw new Error("Selected project manager is invalid.");
  }
  for (const uid of requestedMemberIds) {
    if (!uuidRegex.test(uid)) {
      throw new Error("One or more selected team members are invalid.");
    }
  }

  // Validate every submitted member_id belongs to the same organization (non-client)
  const candidateIds = Array.from(
    new Set([ctx.user.id, managerId, ...requestedMemberIds])
  );
  const { data: validMembers, error: memberLookupError } = await supabase
    .from("memberships")
    .select("user_id, role")
    .eq("organization_id", ctx.organizationId)
    .in("user_id", candidateIds);

  if (memberLookupError) {
    throw new Error("Unable to Assign Project Members. Please Try Again.");
  }

  const validInternalIds = new Set(
    (validMembers ?? [])
      .filter((m) => m.role !== "client")
      .map((m) => String(m.user_id))
  );
  validInternalIds.add(ctx.user.id);

  // Reject any explicitly selected member who is not an authorized internal member
  for (const uid of requestedMemberIds) {
    if (!validInternalIds.has(uid)) {
      throw new Error("Selected user is not an authorized internal team member.");
    }
  }
  if (!validInternalIds.has(managerId)) {
    throw new Error("Selected project manager is not an authorized internal team member.");
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({
      organization_id: ctx.organizationId,
      title,
      description: optStr(formData, "description"),
      client_id: optStr(formData, "client_id"),
      department_id: optStr(formData, "department_id"),
      manager_id: managerId,
      status: str(formData, "status") || "planning",
      priority: str(formData, "priority") || "medium",
      start_date: optStr(formData, "start_date"),
      due_date: optStr(formData, "due_date"),
      budget: ctx.permissions.includes("projects.financials.view")
        ? optNum(formData, "budget")
        : null,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  // Transactionally assign creator, project manager, and all validated selected members
  const memberRows = Array.from(validInternalIds).map((uid) => ({
    organization_id: ctx.organizationId,
    project_id: data.id,
    user_id: uid,
    project_role:
      uid === managerId || uid === ctx.user.id
        ? "project_manager"
        : "contributor",
    added_by: ctx.user.id,
    status: "active",
  }));

  if (memberRows.length > 0) {
    const { error: memberError } = await supabase
      .from("project_members")
      .upsert(memberRows, { onConflict: "project_id,user_id" });
    if (memberError) {
      // Roll back project creation if membership assignment fails
      await supabase
        .from("projects")
        .delete()
        .eq("id", data.id)
        .eq("organization_id", ctx.organizationId);
      throw new Error("Unable to Assign Project Members. Please Try Again.");
    }

    // Notify every newly added project member (deduplicated, excluding creator)
    const notifyMemberIds = Array.from(validInternalIds).filter(
      (uid) => uid !== ctx.user.id
    );
    if (notifyMemberIds.length > 0) {
      await supabase.from("notifications").insert(
        notifyMemberIds.map((uid) => ({
          organization_id: ctx.organizationId,
          user_id: uid,
          title: "Added to project",
          body: `You have been added to Project ${title}.`,
        }))
      );
    }
  }

  // If created from template, instantiate default tasks
  const templateId = optStr(formData, "template_id");
  if (templateId) {
    const { data: tpl } = await supabase
      .from("project_templates")
      .select("default_tasks")
      .eq("id", templateId)
      .maybeSingle();
    const taskTitles = Array.isArray(tpl?.default_tasks) ? (tpl.default_tasks as string[]) : [];
    if (taskTitles.length > 0) {
      await supabase.from("tasks").insert(
        taskTitles.map((t, idx) => ({
          organization_id: ctx.organizationId,
          project_id: data.id,
          title: String(t),
          status: "todo",
          priority: "medium",
          created_by: ctx.user.id,
          position: idx,
        }))
      );
    }
  }

  await logActivity(ctx.organizationId, ctx.user.id, "project.created", "projects", `Created project "${title}"`, data.id);
  await scheduleAutomations(ctx.organizationId, ctx.user.id, "project.created", {
    entityId: data.id,
    entityType: "projects",
    projectId: data.id,
    title,
    priority: str(formData, "priority") || "medium",
  });
  revalidatePath("/projects");
  revalidatePath(`/projects/${data.id}`);
  revalidatePath("/dashboard");
  return { id: data.id, memberCount: memberRows.length };
}

export async function updateProjectStatus(projectId: string, status: string) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "projects.edit", "You do not have permission to update projects.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({ status })
    .eq("id", projectId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "project.status_changed", "projects", `Project status set to ${status}`, projectId);
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
}

export async function duplicateProject(projectId: string) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "projects.create", "You do not have permission to duplicate projects.");
  const supabase = await createClient();
  const { data: orig, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("organization_id", ctx.organizationId)
    .single();
  if (error || !orig) throw new Error("Project not found.");

  const { data: copy, error: copyErr } = await supabase
    .from("projects")
    .insert({
      organization_id: ctx.organizationId,
      client_id: orig.client_id,
      department_id: orig.department_id,
      title: `${orig.title} (Copy)`,
      description: orig.description,
      status: "planning",
      priority: orig.priority,
      manager_id: orig.manager_id,
      budget: orig.budget,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (copyErr) throw new Error(copyErr.message);

  const { data: origTasks } = await supabase
    .from("tasks")
    .select("title, description, priority, estimated_hours")
    .eq("project_id", projectId);
  if (origTasks && origTasks.length > 0) {
    await supabase.from("tasks").insert(
      origTasks.map((t, idx) => ({
        organization_id: ctx.organizationId,
        project_id: copy.id,
        title: t.title,
        description: t.description,
        status: "todo",
        priority: t.priority,
        estimated_hours: t.estimated_hours,
        created_by: ctx.user.id,
        position: idx,
      }))
    );
  }
  await logActivity(ctx.organizationId, ctx.user.id, "project.duplicated", "projects", `Duplicated project "${orig.title}"`, copy.id);
  revalidatePath("/projects");
}

export async function archiveProject(projectId: string, archived: boolean) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "projects.edit", "You do not have permission to archive projects.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .update({ archived, status: archived ? "archived" : "active" })
    .eq("id", projectId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProject(projectId: string) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "projects.delete", "You do not have permission to delete projects.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/projects");
  revalidatePath("/dashboard");
}

export async function addMilestone(projectId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const title = str(formData, "title");
  if (!title) throw new Error("Milestone title is required.");
  const { error } = await supabase.from("milestones").insert({
    organization_id: ctx.organizationId,
    project_id: projectId,
    title,
    due_date: optStr(formData, "due_date"),
    status: "pending",
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/projects/${projectId}`);
}

export async function toggleMilestone(milestoneId: string, projectId: string, completed: boolean) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase
    .from("milestones")
    .update({ status: completed ? "completed" : "pending" })
    .eq("id", milestoneId)
    .eq("organization_id", ctx.organizationId);
  revalidatePath(`/projects/${projectId}`);
}

export async function addProjectMember(projectId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "projects.manage", "You do not have permission to assign project members.");
  const supabase = await createClient();
  const userId = str(formData, "user_id");
  if (!userId) throw new Error("Select a team member.");
  const { error } = await supabase.from("project_members").upsert(
    {
      organization_id: ctx.organizationId,
      project_id: projectId,
      user_id: userId,
      project_role: str(formData, "project_role") || "contributor",
    },
    { onConflict: "project_id,user_id" }
  );
  if (error) throw new Error(error.message);
  revalidatePath(`/projects/${projectId}`);
}

export async function createProjectTemplate(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const name = str(formData, "name");
  const rawTasks = str(formData, "tasks");
  if (!name) throw new Error("Template name is required.");
  const defaultTasks = rawTasks
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const { error } = await supabase.from("project_templates").insert({
    organization_id: ctx.organizationId,
    name,
    description: optStr(formData, "description"),
    default_tasks: defaultTasks,
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/projects");
}

// ==========================================
// Tasks, Subtasks, Checklists & Comments
// ==========================================
export async function createTask(formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "tasks.create", "You do not have permission to create tasks.");
  const supabase = await createClient();
  const title = str(formData, "title");
  const projectId = str(formData, "project_id");
  if (!title || !projectId) throw new Error("Task title and project are required.");

  const tagsRaw = str(formData, "tags");
  const tags = tagsRaw
    ? tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  const rawMulti = formData
    .getAll("assignee_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);
  const legacySingle = optStr(formData, "assignee_id");
  const requestedAssigneeIds = Array.from(
    new Set([...(legacySingle ? [legacySingle] : []), ...rawMulti])
  );

  // Validate every requested assignee belongs to the organization (non-client); role never blocks assignment
  let validatedAssigneeIds: string[] = [];
  if (requestedAssigneeIds.length > 0) {
    const { data: validMembers } = await supabase
      .from("memberships")
      .select("user_id, role")
      .eq("organization_id", ctx.organizationId)
      .in("user_id", requestedAssigneeIds);

    const allowedSet = new Set(
      (validMembers ?? [])
        .filter((m) => m.role !== "client")
        .map((m) => String(m.user_id))
    );
    validatedAssigneeIds = requestedAssigneeIds.filter((uid) => allowedSet.has(uid));
    if (validatedAssigneeIds.length !== requestedAssigneeIds.length) {
      throw new Error("One or more selected assignees are not authorized workspace members.");
    }
  }

  const primaryAssigneeId = validatedAssigneeIds[0] ?? null;
  const priority = str(formData, "priority") || "medium";

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      organization_id: ctx.organizationId,
      project_id: projectId,
      parent_task_id: optStr(formData, "parent_task_id"),
      depends_on_task_id: optStr(formData, "depends_on_task_id"),
      title,
      description: optStr(formData, "description"),
      status: str(formData, "status") || "todo",
      priority,
      assignee_id: primaryAssigneeId,
      reviewer_id: optStr(formData, "reviewer_id"),
      start_date: optStr(formData, "start_date"),
      due_date: optStr(formData, "due_date"),
      estimated_hours: optNum(formData, "estimated_hours"),
      recurring_rule: optStr(formData, "recurring_rule"),
      tags,
      created_by: ctx.user.id,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  // Persist all assignees in task_assignments (many-to-many, duplicate-safe)
  if (validatedAssigneeIds.length > 0) {
    const { error: assignErr } = await supabase
      .from("task_assignments")
      .upsert(
        validatedAssigneeIds.map((uid) => ({
          organization_id: ctx.organizationId,
          task_id: data.id,
          assigned_user_id: uid,
          assigned_by_user_id: ctx.user.id,
        })),
        { onConflict: "task_id,assigned_user_id" }
      );
    if (assignErr) {
      await supabase
        .from("tasks")
        .delete()
        .eq("id", data.id)
        .eq("organization_id", ctx.organizationId);
      throw new Error("Unable to assign task members. Please try again.");
    }

    // Notify every assigned user (deduplicated, excluding self)
    const notifyIds = validatedAssigneeIds.filter((uid) => uid !== ctx.user.id);
    if (notifyIds.length > 0) {
      await supabase.from("notifications").insert(
        notifyIds.map((uid) => ({
          organization_id: ctx.organizationId,
          user_id: uid,
          title: "New task assigned",
          body: `You have been assigned a new task: "${title}" (${priority} priority).`,
        }))
      );
    }
  }

  await logActivity(ctx.organizationId, ctx.user.id, "task.created", "tasks", `Created task "${title}"`, data.id);
  await scheduleAutomations(ctx.organizationId, ctx.user.id, "task.created", {
    entityId: data.id,
    entityType: "tasks",
    projectId,
    assigneeId: primaryAssigneeId,
    assigneeIds: validatedAssigneeIds,
    title,
    priority,
  });

  revalidatePath("/tasks");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/my-work");
  revalidatePath("/dashboard");
}

export async function updateTaskAssignees(taskId: string, assigneeIds: string[]) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "tasks.assign", "You do not have permission to assign tasks.");
  const supabase = await createClient();

  const uniqueRequested = Array.from(
    new Set(assigneeIds.map((id) => String(id).trim()).filter(Boolean))
  );

  const { data: task, error: taskErr } = await supabase
    .from("tasks")
    .select("id, title, project_id, priority")
    .eq("id", taskId)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();
  if (taskErr || !task) throw new Error("Task not found.");

  let validatedIds: string[] = [];
  if (uniqueRequested.length > 0) {
    const { data: validMembers } = await supabase
      .from("memberships")
      .select("user_id, role")
      .eq("organization_id", ctx.organizationId)
      .in("user_id", uniqueRequested);
    const allowedSet = new Set(
      (validMembers ?? [])
        .filter((m) => m.role !== "client")
        .map((m) => String(m.user_id))
    );
    validatedIds = uniqueRequested.filter((uid) => allowedSet.has(uid));
    if (validatedIds.length !== uniqueRequested.length) {
      throw new Error("One or more selected assignees are not authorized workspace members.");
    }
  }

  const { data: existingRows } = await supabase
    .from("task_assignments")
    .select("assigned_user_id")
    .eq("organization_id", ctx.organizationId)
    .eq("task_id", taskId);
  const existingSet = new Set(
    (existingRows ?? []).map((r) => String(r.assigned_user_id))
  );

  const toAdd = validatedIds.filter((uid) => !existingSet.has(uid));
  const toRemove = Array.from(existingSet).filter(
    (uid) => !validatedIds.includes(uid)
  );

  if (toAdd.length > 0) {
    const { error: addErr } = await supabase.from("task_assignments").upsert(
      toAdd.map((uid) => ({
        organization_id: ctx.organizationId,
        task_id: taskId,
        assigned_user_id: uid,
        assigned_by_user_id: ctx.user.id,
      })),
      { onConflict: "task_id,assigned_user_id" }
    );
    if (addErr) throw new Error("Unable to add task assignees.");
  }

  if (toRemove.length > 0) {
    await supabase
      .from("task_assignments")
      .delete()
      .eq("organization_id", ctx.organizationId)
      .eq("task_id", taskId)
      .in("assigned_user_id", toRemove);
  }

  await supabase
    .from("tasks")
    .update({ assignee_id: validatedIds[0] ?? null })
    .eq("id", taskId)
    .eq("organization_id", ctx.organizationId);

  const notifyNew = toAdd.filter((uid) => uid !== ctx.user.id);
  if (notifyNew.length > 0) {
    await supabase.from("notifications").insert(
      notifyNew.map((uid) => ({
        organization_id: ctx.organizationId,
        user_id: uid,
        title: "New task assigned",
        body: `You have been assigned a new task: "${task.title}" (${task.priority} priority).`,
      }))
    );
  }

  revalidatePath("/tasks");
  revalidatePath(`/projects/${task.project_id}`);
  revalidatePath("/my-work");
  revalidatePath("/dashboard");
  return { taskId, assigneeIds: validatedIds };
}

export async function updateTaskStatus(taskId: string, status: string) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "tasks.view", "You do not have permission to update tasks.");
  const supabase = await createClient();
  const allowed = [
    "backlog",
    "todo",
    "in_progress",
    "internal_review",
    "client_review",
    "revision",
    "approved",
    "completed",
    "blocked",
  ];
  if (!allowed.includes(status)) throw new Error("Invalid task status.");
  const { data: task, error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", taskId)
    .eq("organization_id", ctx.organizationId)
    .select("id, title, project_id, assignee_id, priority")
    .single();
  if (error) throw new Error(error.message);

  if (status === "completed" && task) {
    await scheduleAutomations(ctx.organizationId, ctx.user.id, "task.completed", {
      entityId: task.id,
      entityType: "tasks",
      projectId: task.project_id,
      assigneeId: task.assignee_id,
      title: task.title,
      priority: task.priority,
    });
  }

  revalidatePath("/tasks");
  revalidatePath("/my-work");
  revalidatePath("/dashboard");
  if (task?.project_id) revalidatePath(`/projects/${task.project_id}`);
}

export async function deleteTask(taskId: string) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "tasks.edit", "You do not have permission to delete tasks.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/tasks");
  revalidatePath("/my-work");
  revalidatePath("/dashboard");
}

export async function addChecklistItem(taskId: string, title: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  if (!title.trim()) return;
  const { error } = await supabase.from("task_checklists").insert({
    organization_id: ctx.organizationId,
    task_id: taskId,
    title: title.trim(),
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/tasks");
  revalidatePath("/my-work");
}

export async function toggleChecklistItem(itemId: string, completed: boolean) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase
    .from("task_checklists")
    .update({ completed })
    .eq("id", itemId)
    .eq("organization_id", ctx.organizationId);
  revalidatePath("/tasks");
}

export async function addComment(entityType: string, entityId: string, body: string, pathToRevalidate: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  if (!body.trim()) throw new Error("Comment cannot be empty.");
  const { error } = await supabase.from("comments").insert({
    organization_id: ctx.organizationId,
    entity_type: entityType,
    entity_id: entityId,
    user_id: ctx.user.id,
    body: body.trim(),
  });
  if (error) throw new Error(error.message);
  revalidatePath(pathToRevalidate);
}

// ==========================================
// Team, Departments, Roles, Invites & Leave
// ==========================================
export async function createInvite(email: string, role: string, clientId?: string) {
  const ctx = await getWorkspaceContext();
  if (!["owner", "admin"].includes(ctx.role)) {
    throw new Error("Only workspace owners and admins can invite members.");
  }
  const allowed = [
    "admin",
    "project_manager",
    "department_manager",
    "account_manager",
    "finance_manager",
    "member",
    "freelancer",
    "client",
  ];
  if (!allowed.includes(role)) throw new Error("Invalid invitation role.");
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    throw new Error("Enter a valid email address.");
  }
  const token = crypto.randomUUID() + crypto.randomUUID().replaceAll("-", "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const supabase = await createClient();
  const { error } = await supabase.from("workspace_invites").insert({
    organization_id: ctx.organizationId,
    email: normalizedEmail,
    role,
    client_id: role === "client" && clientId ? clientId : null,
    token_hash: tokenHash,
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "member.invited", "workspace_invites", `Invited ${normalizedEmail} as ${role}`);
  revalidatePath("/team");
  revalidatePath("/users");
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${origin.replace(/\/$/, "")}/login?token=${encodeURIComponent(token)}`;
}

export async function updateMemberRole(membershipId: string, role: string) {
  const ctx = await getWorkspaceContext();
  if (!ADMIN_ROLES.includes(ctx.role)) {
    throw new Error("Only owners and admins can update roles.");
  }
  if (!VALID_WORKSPACE_ROLES.includes(role)) {
    throw new Error("Invalid workspace role.");
  }
  if (role === "owner" && ctx.role !== "owner") {
    throw new Error("Only a workspace owner can assign the owner role.");
  }
  const supabase = await createClient();
  const { data: target, error: targetErr } = await supabase
    .from("memberships")
    .select("id, user_id, role")
    .eq("id", membershipId)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();
  if (targetErr || !target) throw new Error("Membership not found.");
  if (target.role === "owner" && ctx.role !== "owner") {
    throw new Error("Only a workspace owner can modify another owner's role.");
  }
  if (target.role === "owner" && role !== "owner") {
    const { count } = await supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.organizationId)
      .eq("role", "owner");
    if ((count ?? 0) <= 1) {
      throw new Error("Cannot demote the only workspace owner.");
    }
  }
  const { error } = await supabase
    .from("memberships")
    .update({ role })
    .eq("id", membershipId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "member.role_updated", "memberships", `Updated member role to ${role}`, membershipId);
  revalidatePath("/team");
  revalidatePath("/users");
  revalidatePath("/roles");
}

export async function updateMyProfile(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const skillsRaw = str(formData, "skills");
  const skills = skillsRaw
    ? skillsRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: str(formData, "full_name") || ctx.user.fullName,
      job_title: optStr(formData, "job_title"),
      bio: optStr(formData, "bio"),
      hourly_rate: optNum(formData, "hourly_rate"),
      availability_status: str(formData, "availability_status") || "available",
      weekly_capacity_hours: optNum(formData, "weekly_capacity_hours") ?? 40,
      skills,
    })
    .eq("id", ctx.user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/team");
  revalidatePath("/users");
  revalidatePath("/workload");
  revalidatePath("/settings");
  revalidatePath("/profile");
}

export async function createDepartment(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const db = await createClient();
  const { error } = await db.rpc("department_command", {
    p_org: ctx.organizationId, p_action: "create", p_id: null,
    p_payload: { name: str(formData, "name"), description: optStr(formData, "description"), leadId: optStr(formData, "lead_id"), memberIds: formData.getAll("memberIds"), status: "active" },
  });
  if (error) throw new Error(error.message);
  revalidatePath("/departments"); revalidatePath("/team");
}

export async function deleteDepartment(departmentId: string) {
  const ctx = await getWorkspaceContext();
  const db = await createClient();
  const { error } = await db.rpc("department_command", { p_org: ctx.organizationId, p_action: "delete", p_id: departmentId, p_payload: {} });
  if (error) throw new Error(error.message);
  revalidatePath("/departments"); revalidatePath("/team");
}

export async function createLeaveRequest(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const startDate = str(formData, "start_date");
  const endDate = str(formData, "end_date");
  if (!startDate || !endDate) throw new Error("Start and end dates are required.");
  const { error } = await supabase.from("leave_requests").insert({
    organization_id: ctx.organizationId,
    user_id: ctx.user.id,
    leave_type: str(formData, "leave_type") || "annual",
    start_date: startDate,
    end_date: endDate,
    reason: optStr(formData, "reason"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/team");
  revalidatePath("/calendar");
}

export async function updateLeaveStatus(leaveId: string, status: "approved" | "rejected") {
  const ctx = await getWorkspaceContext();
  if (!MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace managers and admins can approve or reject leave requests.");
  }
  if (!["approved", "rejected"].includes(status)) {
    throw new Error("Invalid leave status.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("leave_requests")
    .update({ status, approved_by: ctx.user.id })
    .eq("id", leaveId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/team");
  revalidatePath("/calendar");
}

// ==========================================
// Campaigns
// ==========================================
export async function createCampaign(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const name = str(formData, "name");
  if (!name) throw new Error("Campaign name is required.");
  const channels = formData.getAll("channels").map(String).filter(Boolean);
  const kpiTarget = optStr(formData, "kpi_target");
  const { error } = await supabase.from("campaigns").insert({
    organization_id: ctx.organizationId,
    name,
    client_id: optStr(formData, "client_id"),
    objective: optStr(formData, "objective"),
    target_audience: optStr(formData, "target_audience"),
    strategy: optStr(formData, "strategy"),
    channel: channels[0] ?? (str(formData, "channel") || "multi_channel"),
    channels,
    status: str(formData, "status") || "planning",
    start_date: optStr(formData, "start_date"),
    end_date: optStr(formData, "end_date"),
    budget: optNum(formData, "budget"),
    progress: optNum(formData, "progress") ?? 0,
    assigned_to: optStr(formData, "assigned_to"),
    kpis: kpiTarget ? { primary_kpi: kpiTarget } : {},
  });
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "campaign.created", "campaigns", `Created campaign "${name}"`);
  revalidatePath("/campaigns");
  revalidatePath("/dashboard");
}

export async function updateCampaignProgress(campaignId: string, status: string, progress: number) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const { error } = await supabase
    .from("campaigns")
    .update({ status, progress: Math.max(0, Math.min(100, progress)) })
    .eq("id", campaignId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/campaigns");
}

export async function deleteCampaign(campaignId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase.from("campaigns").delete().eq("id", campaignId).eq("organization_id", ctx.organizationId);
  revalidatePath("/campaigns");
}

// ==========================================
// Creative Studio & Content Calendar
// ==========================================
export async function createContentItem(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const title = str(formData, "title");
  if (!title) throw new Error("Content title is required.");
  const { error } = await supabase.from("content_items").insert({
    organization_id: ctx.organizationId,
    project_id: optStr(formData, "project_id"),
    client_id: optStr(formData, "client_id"),
    campaign_id: optStr(formData, "campaign_id"),
    title,
    content_type: str(formData, "content_type") || "social_post",
    platform: str(formData, "platform") || "instagram",
    caption: optStr(formData, "caption"),
    hashtags: optStr(formData, "hashtags"),
    description: optStr(formData, "description"),
    asset_url: assertOptionalHttpUrl(optStr(formData, "asset_url"), "Asset URL"),
    status: str(formData, "status") || "draft",
    publish_date: optStr(formData, "publish_date"),
    designer_id: optStr(formData, "designer_id"),
    copywriter_id: optStr(formData, "copywriter_id"),
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "content.created", "content_items", `Created content item "${title}"`);
  revalidatePath("/creative-studio");
  revalidatePath("/content-calendar");
}

export async function updateContentStatus(itemId: string, status: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase
    .from("content_items")
    .update({ status })
    .eq("id", itemId)
    .eq("organization_id", ctx.organizationId);
  revalidatePath("/creative-studio");
  revalidatePath("/content-calendar");
}

export async function deleteContentItem(itemId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase.from("content_items").delete().eq("id", itemId).eq("organization_id", ctx.organizationId);
  revalidatePath("/creative-studio");
  revalidatePath("/content-calendar");
}

// ==========================================
// Creative Approval Workflow
// ==========================================
export async function createApproval(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const title = str(formData, "title");
  if (!title) throw new Error("Deliverable title is required.");
  const assetUrl = assertOptionalHttpUrl(optStr(formData, "asset_url"), "Asset URL");
  const { data, error } = await supabase
    .from("creative_approvals")
    .insert({
      organization_id: ctx.organizationId,
      project_id: optStr(formData, "project_id"),
      client_id: optStr(formData, "client_id"),
      title,
      content_type: str(formData, "content_type") || "design",
      asset_url: assetUrl,
      status: str(formData, "status") || "pending_internal",
      feedback: optStr(formData, "feedback"),
      submitted_by: ctx.user.id,
      version: 1,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await supabase.from("approval_revisions").insert({
    organization_id: ctx.organizationId,
    approval_id: data.id,
    version: 1,
    asset_url: assetUrl,
    notes: optStr(formData, "feedback") ?? "Initial designer submission",
    decision: "submitted",
    decided_by: ctx.user.id,
  });

  await runAutomations(supabase, ctx.organizationId, ctx.user.id, "approval.submitted", {
    entityId: data.id,
    entityType: "creative_approvals",
    projectId: optStr(formData, "project_id"),
    title,
  });

  revalidatePath("/approvals");
  revalidatePath("/dashboard");
  revalidatePath("/portal");
}

export async function decideApproval(
  approvalId: string,
  decision: "pending_client" | "approved" | "revision_requested" | "final_delivered",
  notes: string
) {
  const ctx = await getWorkspaceContext();
  const allowedDecisions = ["pending_client", "approved", "revision_requested", "final_delivered"];
  if (!allowedDecisions.includes(decision)) {
    throw new Error("Invalid approval decision.");
  }
  if (ctx.role === "client" && !["approved", "revision_requested"].includes(decision)) {
    throw new Error("Clients can only approve or request revisions.");
  }
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("creative_approvals")
    .select("id, title, version, asset_url, project_id")
    .eq("id", approvalId)
    .eq("organization_id", ctx.organizationId)
    .single();
  if (!current) throw new Error("Approval item not found.");

  const nextVersion = decision === "revision_requested" ? (current.version ?? 1) + 1 : current.version ?? 1;
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("creative_approvals")
    .update({
      status: decision,
      feedback: notes || null,
      reviewer_id: ctx.user.id,
      reviewed_at: now,
      approved_at: decision === "approved" || decision === "final_delivered" ? now : null,
      version: nextVersion,
    })
    .eq("id", approvalId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);

  if (ctx.role !== "client") {
    await supabase.from("approval_revisions").insert({
      organization_id: ctx.organizationId,
      approval_id: approvalId,
      version: nextVersion,
      asset_url: current.asset_url,
      notes: notes || `Marked as ${decision.replaceAll("_", " ")}`,
      decision,
      decided_by: ctx.user.id,
    });
  }

  if (decision === "revision_requested") {
    await runAutomations(supabase, ctx.organizationId, ctx.user.id, "approval.revision_requested", {
      entityId: approvalId,
      entityType: "creative_approvals",
      projectId: current.project_id,
      title: current.title,
    });
  } else if (decision === "approved") {
    await runAutomations(supabase, ctx.organizationId, ctx.user.id, "approval.approved", {
      entityId: approvalId,
      entityType: "creative_approvals",
      projectId: current.project_id,
      title: current.title,
    });
  }

  revalidatePath("/approvals");
  revalidatePath("/portal");
  revalidatePath("/dashboard");
}

// ==========================================
// Calendar & Files
// ==========================================
export async function createCalendarEvent(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const title = str(formData, "title");
  const startsAt = str(formData, "starts_at");
  if (!title || !startsAt) throw new Error("Event title and start time are required.");
  const { error } = await supabase.from("calendar_events").insert({
    organization_id: ctx.organizationId,
    title,
    event_type: str(formData, "event_type") || "meeting",
    description: optStr(formData, "description"),
    starts_at: startsAt,
    ends_at: optStr(formData, "ends_at"),
    project_id: optStr(formData, "project_id"),
    client_id: optStr(formData, "client_id"),
    recurring_rule: optStr(formData, "recurring_rule"),
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
}

export async function deleteCalendarEvent(eventId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase.from("calendar_events").delete().eq("id", eventId).eq("organization_id", ctx.organizationId);
  revalidatePath("/calendar");
}

export async function deleteProjectFile(fileId: string, _storagePath?: string) {
  void _storagePath;
  const ctx = await getWorkspaceContext();
  if (!ADMIN_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace owners and admins can delete project files.");
  }
  const supabase = await createClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("project_files")
    .select("id, storage_path")
    .eq("id", fileId)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();
  if (fetchErr || !existing) throw new Error("File record not found.");

  const { error: delErr } = await supabase
    .from("project_files")
    .delete()
    .eq("id", fileId)
    .eq("organization_id", ctx.organizationId);
  if (delErr) throw new Error(delErr.message);

  const verifiedPath = existing.storage_path;
  if (
    verifiedPath &&
    !verifiedPath.startsWith("http") &&
    verifiedPath.startsWith(`${ctx.organizationId}/`)
  ) {
    await supabase.storage.from("truvo-files").remove([verifiedPath]);
  }
  revalidatePath("/files");
}

export async function toggleFileApproved(fileId: string, approved: boolean) {
  const ctx = await getWorkspaceContext();
  if (!MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace managers and admins can approve files.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("project_files")
    .update({ is_approved_asset: approved })
    .eq("id", fileId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/files");
}

// ==========================================
// Time Tracking (Live Timer + Timesheets)
// ==========================================
export async function startTimer(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const description = str(formData, "description") || "Active work session";

  // Stop any existing running timers for this user
  const { data: running } = await supabase
    .from("time_entries")
    .select("id, started_at")
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.user.id)
    .eq("is_running", true);

  for (const r of running ?? []) {
    const mins = r.started_at
      ? Math.max(1, Math.round((Date.now() - new Date(r.started_at).getTime()) / 60000))
      : 1;
    await supabase
      .from("time_entries")
      .update({ is_running: false, ended_at: new Date().toISOString(), duration_minutes: mins })
      .eq("id", r.id)
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.user.id);
  }

  const { error } = await supabase.from("time_entries").insert({
    organization_id: ctx.organizationId,
    user_id: ctx.user.id,
    project_id: optStr(formData, "project_id"),
    task_id: optStr(formData, "task_id"),
    description,
    billable: formData.get("billable") !== "off",
    started_at: new Date().toISOString(),
    is_running: true,
    duration_minutes: 0,
    work_date: new Date().toISOString().slice(0, 10),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/time-tracking");
  revalidatePath("/work-logs");
}

export async function stopTimer(entryId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const { data: entry } = await supabase
    .from("time_entries")
    .select("started_at, user_id")
    .eq("id", entryId)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();
  if (!entry) throw new Error("Running timer not found.");
  if (entry.user_id !== ctx.user.id && !MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("You can only stop your own timer.");
  }
  const mins = entry.started_at
    ? Math.max(1, Math.round((Date.now() - new Date(entry.started_at).getTime()) / 60000))
    : 1;
  const { error } = await supabase
    .from("time_entries")
    .update({ is_running: false, ended_at: new Date().toISOString(), duration_minutes: mins })
    .eq("id", entryId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/time-tracking");
  revalidatePath("/work-logs");
}

export async function logManualTime(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const description = str(formData, "description");
  const minutes = optNum(formData, "duration_minutes");
  if (!description || !minutes || minutes <= 0) {
    throw new Error("Description and duration (>0 minutes) are required.");
  }
  const { error } = await supabase.from("time_entries").insert({
    organization_id: ctx.organizationId,
    user_id: ctx.user.id,
    project_id: optStr(formData, "project_id"),
    task_id: optStr(formData, "task_id"),
    description,
    duration_minutes: Math.round(minutes),
    billable: formData.get("billable") === "on",
    work_date: str(formData, "work_date") || new Date().toISOString().slice(0, 10),
    is_running: false,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/time-tracking");
  revalidatePath("/work-logs");
}

export async function updateTimesheetApproval(entryId: string, approvalStatus: "approved" | "rejected") {
  const ctx = await getWorkspaceContext();
  if (!MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace managers and admins can approve timesheets.");
  }
  if (!["approved", "rejected"].includes(approvalStatus)) {
    throw new Error("Invalid timesheet approval status.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("time_entries")
    .update({ approval_status: approvalStatus })
    .eq("id", entryId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/time-tracking");
  revalidatePath("/work-logs");
}

export async function deleteTimeEntry(entryId: string) {
  const ctx = await getWorkspaceContext();
  if (!ADMIN_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace owners and admins can delete timesheet entries.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("time_entries")
    .delete()
    .eq("id", entryId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/time-tracking");
  revalidatePath("/work-logs");
}

// ==========================================
// Finance, Invoices, Payments, Expenses & Retainers
// ==========================================
export async function createInvoice(formData: FormData) {
  const ctx = await getWorkspaceContext();
  if (!FINANCE_ROLES.includes(ctx.role)) {
    throw new Error("Only finance managers, admins, and owners can create invoices.");
  }
  const supabase = await createClient();
  const invoiceNumber = str(formData, "invoice_number") || `INV-${Date.now().toString().slice(-6)}`;
  const amount = optNum(formData, "amount");
  if (!amount || amount <= 0) throw new Error("Valid invoice amount is required.");
  const { error } = await supabase.from("invoices").insert({
    organization_id: ctx.organizationId,
    client_id: optStr(formData, "client_id"),
    project_id: optStr(formData, "project_id"),
    invoice_number: invoiceNumber,
    amount,
    currency: str(formData, "currency") || "LKR",
    tax_rate: optNum(formData, "tax_rate") ?? 0,
    discount_amount: optNum(formData, "discount_amount") ?? 0,
    status: str(formData, "status") || "draft",
    issued_at: optStr(formData, "issued_at") ?? new Date().toISOString().slice(0, 10),
    due_date: optStr(formData, "due_date"),
    notes: optStr(formData, "notes"),
  });
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "invoice.created", "invoices", `Created invoice ${invoiceNumber}`);
  revalidatePath("/invoices");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function updateInvoiceStatus(invoiceId: string, status: string) {
  const ctx = await getWorkspaceContext();
  if (!FINANCE_ROLES.includes(ctx.role)) {
    throw new Error("Only finance managers, admins, and owners can update invoice status.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update({ status })
    .eq("id", invoiceId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  if (status === "overdue") {
    await runAutomations(supabase, ctx.organizationId, ctx.user.id, "invoice.overdue", {
      entityId: invoiceId,
      entityType: "invoices",
      title: `Invoice ${invoiceId.slice(0, 6)}`,
    });
  }
  revalidatePath("/invoices");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function recordPayment(invoiceId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  if (!FINANCE_ROLES.includes(ctx.role)) {
    throw new Error("Only finance managers, admins, and owners can record payments.");
  }
  const supabase = await createClient();
  const amount = optNum(formData, "amount");
  if (!amount || amount <= 0) throw new Error("Payment amount must be greater than zero.");

  const { data: invCheck } = await supabase
    .from("invoices")
    .select("id, amount")
    .eq("id", invoiceId)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();
  if (!invCheck) throw new Error("Invoice not found in this workspace.");

  const { error } = await supabase.from("payments").insert({
    organization_id: ctx.organizationId,
    invoice_id: invoiceId,
    amount,
    currency: str(formData, "currency") || "LKR",
    payment_method: str(formData, "payment_method") || "bank_transfer",
    reference: optStr(formData, "reference"),
    paid_at: str(formData, "paid_at") || new Date().toISOString().slice(0, 10),
    recorded_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);

  const { data: allPayments } = await supabase
    .from("payments")
    .select("amount")
    .eq("invoice_id", invoiceId)
    .eq("organization_id", ctx.organizationId);
  const paidSum = (allPayments ?? []).reduce((acc, p) => acc + Number(p.amount ?? 0), 0);
  const total = Number(invCheck.amount ?? 0);
  const nextStatus = paidSum >= total ? "paid" : "partially_paid";
  const { error: invErr } = await supabase
    .from("invoices")
    .update({ status: nextStatus })
    .eq("id", invoiceId)
    .eq("organization_id", ctx.organizationId);
  if (invErr) throw new Error(invErr.message);

  revalidatePath("/invoices");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function createExpense(formData: FormData) {
  const ctx = await getWorkspaceContext();
  if (!FINANCE_ROLES.includes(ctx.role)) {
    throw new Error("Only finance managers, admins, and owners can record expenses.");
  }
  const supabase = await createClient();
  const description = str(formData, "description");
  const amount = optNum(formData, "amount");
  if (!description || !amount || amount <= 0) throw new Error("Description and valid amount are required.");
  const { error } = await supabase.from("expenses").insert({
    organization_id: ctx.organizationId,
    project_id: optStr(formData, "project_id"),
    category: str(formData, "category") || "software",
    vendor: optStr(formData, "vendor"),
    description,
    amount,
    currency: str(formData, "currency") || "LKR",
    incurred_on: str(formData, "incurred_on") || new Date().toISOString().slice(0, 10),
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/expenses");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

export async function deleteExpense(expenseId: string) {
  const ctx = await getWorkspaceContext();
  if (!ADMIN_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace owners and admins can delete expenses.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/expenses");
  revalidatePath("/finance");
}

export async function updateRetainerStatus(serviceId: string, status: string) {
  const ctx = await getWorkspaceContext();
  if (!FINANCE_ROLES.includes(ctx.role)) {
    throw new Error("Only finance managers, admins, and owners can update retainer status.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("client_services")
    .update({ status })
    .eq("id", serviceId)
    .eq("organization_id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/retainers");
}

// ==========================================
// Automations, Knowledge Base, Integrations, Settings & Client Portal
// ==========================================
export async function createAutomation(formData: FormData) {
  const ctx = await getWorkspaceContext();
  if (!MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace managers and admins can create automations.");
  }
  const supabase = await createClient();
  const name = str(formData, "name");
  if (!name) throw new Error("Rule name is required.");
  const priorityFilter = optStr(formData, "condition_priority");
  const { error } = await supabase.from("automations").insert({
    organization_id: ctx.organizationId,
    name,
    trigger_event: str(formData, "trigger_event") || "project.created",
    action_type: str(formData, "action_type") || "create_default_tasks",
    conditions: priorityFilter ? { priority: priorityFilter } : {},
    enabled: formData.get("enabled") !== "off",
    created_by: ctx.user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/automations");
}

export async function toggleAutomation(id: string, enabled: boolean) {
  const ctx = await getWorkspaceContext();
  if (!MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace managers and admins can update automations.");
  }
  const supabase = await createClient();
  await supabase
    .from("automations")
    .update({ enabled })
    .eq("id", id)
    .eq("organization_id", ctx.organizationId);
  revalidatePath("/automations");
}

export async function deleteAutomation(id: string) {
  const ctx = await getWorkspaceContext();
  if (!MANAGER_ROLES.includes(ctx.role)) {
    throw new Error("Only workspace managers and admins can delete automations.");
  }
  const supabase = await createClient();
  await supabase.from("automations").delete().eq("id", id).eq("organization_id", ctx.organizationId);
  revalidatePath("/automations");
}

export async function testRunAutomation(id: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const { data: rule } = await supabase
    .from("automations")
    .select("*")
    .eq("id", id)
    .eq("organization_id", ctx.organizationId)
    .single();
  if (!rule) throw new Error("Automation not found.");
  await runAutomations(supabase, ctx.organizationId, ctx.user.id, rule.trigger_event, {
    title: `Manual test: ${rule.name}`,
    assigneeId: ctx.user.id,
  });
  revalidatePath("/automations");
}

export async function createKnowledgeArticle(formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const title = str(formData, "title");
  const content = str(formData, "content");
  if (!title || !content) throw new Error("Title and content are required.");
  const tagsRaw = str(formData, "tags");
  const tags = tagsRaw ? tagsRaw.split(",").map((t) => t.trim()).filter(Boolean) : [];
  const { error } = await supabase.from("knowledge_articles").insert({
    organization_id: ctx.organizationId,
    title,
    category: str(formData, "category") || "sop",
    content,
    tags,
    author_id: ctx.user.id,
    published: true,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/knowledge-base");
}

export async function deleteKnowledgeArticle(articleId: string) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  await supabase.from("knowledge_articles").delete().eq("id", articleId).eq("organization_id", ctx.organizationId);
  revalidatePath("/knowledge-base");
}

export async function saveIntegrationConfig(formData: FormData) {
  const ctx = await getWorkspaceContext();
  assertPermission(ctx, "integrations.manage", "Only authorized administrators can configure integrations.");
  const supabase = await createClient();
  const provider = str(formData, "provider");
  const name = str(formData, "name");
  const category = str(formData, "category") || "analytics";
  const accountId = optStr(formData, "account_id");
  const webhookUrl = assertOptionalHttpUrl(optStr(formData, "webhook_url"), "Webhook URL");
  const status = accountId || webhookUrl ? "configured" : "disconnected";

  const { error } = await supabase.from("integrations").upsert(
    {
      organization_id: ctx.organizationId,
      provider,
      name,
      category,
      status,
      config: { account_id: accountId, webhook_url: webhookUrl },
      updated_by: ctx.user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id,provider" }
  );
  if (error) throw new Error(error.message);
  await logActivity(ctx.organizationId, ctx.user.id, "integration.updated", "integrations", `Updated ${name} integration settings`);
  revalidatePath("/integrations");
}

export async function updateWorkspaceSettings(formData: FormData) {
  const ctx = await getWorkspaceContext();
  if (!["owner", "admin"].includes(ctx.role)) {
    throw new Error("Only owners and admins can update workspace settings.");
  }
  const name = str(formData, "organization_name");
  if (!name) throw new Error("Organization name is required.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("organizations")
    .update({ name })
    .eq("id", ctx.organizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

export async function submitClientRequest(clientId: string, formData: FormData) {
  const ctx = await getWorkspaceContext();
  const supabase = await createClient();
  const title = str(formData, "title");
  const description = str(formData, "description");
  if (!title || !description) throw new Error("Title and description are required.");
  const { error } = await supabase.from("client_requests").insert({
    organization_id: ctx.organizationId,
    client_id: clientId,
    submitted_by: ctx.user.id,
    title,
    description,
    priority: str(formData, "priority") || "medium",
    status: "submitted",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/portal");
  revalidatePath(`/clients/${clientId}`);
}
