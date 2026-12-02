import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { FileUploader } from "@/components/file-uploader";
import { Card, EmptyState, StatusPill, SubmitButton } from "@/components/ui";
import { deleteProjectFile, toggleFileApproved } from "@/lib/actions";
import { CheckCircle2, FolderOpen, Trash2 } from "lucide-react";
import { format } from "date-fns";

export default async function FilesPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "files.view");
  const supabase = await createClient();
  const isRestrictedRole = ctx.role === "member" || ctx.role === "freelancer";

  const [filesRes, clientsRes, projectsRes, deptsRes, myProjectMembersRes] =
    await Promise.all([
      readOrganizationRows(
        ctx,
        supabase
          .from("project_files")
          .select("*, clients(name), projects(title)")
          .eq("organization_id", ctx.organizationId)
          .order("created_at", { ascending: false })
          .limit(200),
      ),
      isRestrictedRole
        ? Promise.resolve({ data: [] as { id: string; name: string }[] })
        : readOrganizationRows(
            ctx,
            supabase
              .from("clients")
              .select("id, name")
              .eq("organization_id", ctx.organizationId)
              .order("name")
              .limit(200),
          ),
      readOrganizationRows(
        ctx,
        supabase
          .from("projects")
          .select("id, title")
          .eq("organization_id", ctx.organizationId)
          .order("title")
          .limit(200),
      ),
      readOrganizationRows(
        ctx,
        supabase
          .from("departments")
          .select("id, name")
          .is("archived_at", null)
          .eq("organization_id", ctx.organizationId)
          .order("name")
          .limit(100),
      ),
      isRestrictedRole
        ? readOrganizationRows(
            ctx,
            supabase
              .from("project_members")
              .select("project_id")
              .eq("organization_id", ctx.organizationId)
              .eq("user_id", ctx.user.id),
          )
        : Promise.resolve({ data: [] as { project_id: string }[] }),
    ]);

  const allowedProjectIds = new Set(
    (myProjectMembersRes.data ?? []).map((pm) => String(pm.project_id)),
  );
  const files = isRestrictedRole
    ? (filesRes.data ?? []).filter(
        (f) =>
          f.uploaded_by === ctx.user.id ||
          (f.project_id && allowedProjectIds.has(String(f.project_id))),
      )
    : (filesRes.data ?? []);
  const visibleProjects = isRestrictedRole
    ? ((projectsRes.data ?? []) as { id: string; title: string }[]).filter(
        (p) => allowedProjectIds.has(p.id),
      )
    : ((projectsRes.data ?? []) as { id: string; title: string }[]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="File Management"
        description="Client folders, project assets, department documents, tagging, and approved asset library in Supabase Storage."
      />

      <FileUploader
        organizationId={ctx.organizationId}
        userId={ctx.user.id}
        clients={(clientsRes.data ?? []) as { id: string; name: string }[]}
        projects={visibleProjects}
        departments={(deptsRes.data ?? []) as { id: string; name: string }[]}
      />

      {files.length === 0 ? (
        <EmptyState
          title="No files uploaded yet"
          description="Upload images, videos, PDFs, or contracts above to organize them by client, project, and folder."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3.5">File</th>
                  <th className="px-5 py-3.5">Folder / Context</th>
                  <th className="px-5 py-3.5">Tags</th>
                  <th className="px-5 py-3.5">Library Status</th>
                  <th className="px-5 py-3.5">Uploaded</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {files.map((f) => (
                  <tr key={f.id} className="hover:bg-surface-muted/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <FolderOpen size={15} className="text-brand shrink-0" />
                        <div>
                          <div className="font-bold text-ink">
                            {f.file_name}
                          </div>
                          <div className="text-[11px] text-muted">
                            {f.mime_type ?? "file"} · v{f.version ?? 1}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-muted">
                      <div className="capitalize font-semibold text-ink">
                        {f.folder}
                      </div>
                      <div className="text-[11px]">
                        {(f.clients as { name?: string } | null)?.name ?? ""}
                        {(f.projects as { title?: string } | null)?.title
                          ? ` · ${(f.projects as { title?: string } | null)?.title}`
                          : ""}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {((f.tags as string[] | null) ?? []).map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-brand/12 px-1.5 py-0.5 text-[10px] font-bold text-brand"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill
                        value={f.is_approved_asset ? "approved" : "draft"}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-muted">
                      {format(new Date(f.created_at), "dd MMM yyyy")}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <form
                          action={toggleFileApproved.bind(
                            null,
                            f.id,
                            !f.is_approved_asset,
                          )}
                        >
                          <SubmitButton
                            variant="outline"
                            size="sm"
                            pendingText="Updating..."
                            className="h-7 gap-1 px-2 text-[11px] font-bold hover:border-brand"
                          >
                            <CheckCircle2 size={12} className="text-brand" />
                            {f.is_approved_asset
                              ? "Unapprove"
                              : "Mark Approved"}
                          </SubmitButton>
                        </form>
                        <form
                          action={deleteProjectFile.bind(
                            null,
                            f.id,
                            f.storage_path,
                          )}
                        >
                          <SubmitButton
                            variant="ghost"
                            size="icon"
                            pendingText=""
                            aria-label={`Delete file ${f.file_name}`}
                            title="Delete file"
                            className="h-8 w-8 text-muted hover:text-brand"
                          >
                            <Trash2 size={13} />
                          </SubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
