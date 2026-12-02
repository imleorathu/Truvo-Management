import { readOrganizationRows } from "@/services/supabase/organization-read";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Select,
  StatusPill,
  SubmitButton,
  Textarea,
} from "@/components/ui";
import { createKnowledgeArticle, deleteKnowledgeArticle } from "@/lib/actions";
import { BookOpen, Trash2 } from "lucide-react";
import { format } from "date-fns";

export default async function KnowledgeBasePage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "knowledge.view");
  const supabase = await createClient();

  const { data: articles } = await readOrganizationRows(
    ctx,
    supabase
      .from("knowledge_articles")
      .select("*")
      .eq("organization_id", ctx.organizationId)
      .order("updated_at", { ascending: false }),
  );

  const list = articles ?? [];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Knowledge Base"
        description="Agency SOPs, client onboarding playbooks, creative brand guidelines, and internal documentation."
      />

      <Card className="p-6">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <BookOpen size={16} className="text-brand" /> Publish Knowledge
          Article / SOP
        </div>
        <form
          action={createKnowledgeArticle}
          className="mt-4 grid gap-4 md:grid-cols-3"
        >
          <div>
            <FieldLabel>Title *</FieldLabel>
            <Input
              name="title"
              required
              placeholder="e.g. Client Onboarding Checklist"
            />
          </div>
          <div>
            <FieldLabel>Category</FieldLabel>
            <Select name="category" defaultValue="sop">
              <option value="sop">Standard Operating Procedure</option>
              <option value="branding">Brand Guidelines</option>
              <option value="onboarding">Client Onboarding</option>
              <option value="media_buying">Media Buying Playbook</option>
              <option value="hr">Team & HR Policy</option>
            </Select>
          </div>
          <div>
            <FieldLabel>Tags (comma-separated)</FieldLabel>
            <Input name="tags" placeholder="onboarding, design, qa" />
          </div>
          <div className="md:col-span-3">
            <FieldLabel>Article Content *</FieldLabel>
            <Textarea
              name="content"
              required
              rows={4}
              placeholder="Write step-by-step instructions, checklists, or standards..."
            />
          </div>
          <div className="flex justify-end md:col-span-3">
            <SubmitButton pendingText="Publishing...">
              Publish Article
            </SubmitButton>
          </div>
        </form>
      </Card>

      {list.length === 0 ? (
        <EmptyState
          title="Knowledge Base is empty"
          description="Publish your first SOP or agency playbook so the entire team shares one source of truth."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <StatusPill value={a.category} />
                  <h3 className="mt-2 text-base font-medium text-ink">
                    {a.title}
                  </h3>
                </div>
                <form action={deleteKnowledgeArticle.bind(null, a.id)}>
                  <SubmitButton
                    variant="ghost"
                    size="icon"
                    pendingText=""
                    aria-label={`Delete article ${a.title}`}
                    title="Delete article"
                    className="h-8 w-8 text-muted hover:text-brand"
                  >
                    <Trash2 size={14} />
                  </SubmitButton>
                </form>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-muted">
                {a.content}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
                <div className="flex flex-wrap gap-1">
                  {((a.tags as string[] | null) ?? []).map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-brand/12 px-1.5 py-0.5 text-[10px] font-bold text-brand"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
                <span>
                  Updated {format(new Date(a.updated_at), "dd MMM yyyy")}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
