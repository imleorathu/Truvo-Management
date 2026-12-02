import { readOrganizationRows } from "@/services/supabase/organization-read";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  Card,
  EmptyState,
  FieldLabel,
  Input,
  ParticleButton,
  Select,
  StatusPill,
  SubmitButton,
  Textarea,
} from "@/components/ui";
import {
  createContentItem,
  deleteContentItem,
  updateContentStatus,
} from "@/lib/actions";
import { CalendarRange, Palette, Trash2 } from "lucide-react";

const CONTENT_TYPES = [
  "social_post",
  "reel",
  "video",
  "poster",
  "banner",
  "branding",
  "advertisement",
  "presentation",
  "website_graphic",
];

const PLATFORMS = [
  "Instagram",
  "Facebook",
  "TikTok",
  "YouTube",
  "LinkedIn",
  "Google Ads",
  "Website",
  "Email",
];

export default async function CreativeStudioPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "creative.view");
  const supabase = await createClient();

  const [itemsRes, clientsRes, projectsRes, membersRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("content_items")
        .select("*, clients(name), projects(title)")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false }),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("clients")
        .select("id, name")
        .eq("organization_id", ctx.organizationId)
        .order("name"),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("projects")
        .select("id, title")
        .eq("organization_id", ctx.organizationId)
        .order("title"),
    ),
    readOrganizationRows(
      ctx,
      supabase
        .from("memberships")
        .select("user_id, role, profiles(full_name)")
        .eq("organization_id", ctx.organizationId),
    ),
  ]);

  type MemberJoin = {
    user_id: string;
    role: string;
    profiles: { full_name: string | null } | null;
  };
  const members = ((membersRes.data ?? []) as unknown as MemberJoin[])
    .filter((m) => m.role !== "client")
    .map((m) => ({
      id: m.user_id,
      name: m.profiles?.full_name ?? "Team Member",
    }));

  const items = itemsRes.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Creative Studio"
        description="Produce social posts, reels, videos, posters, branding, and ad creatives with captions, hashtags, and assignments."
        action={
          <Link
            href="/content-calendar"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-medium text-[#080808]"
          >
            <CalendarRange size={14} /> Content Calendar
          </Link>
        }
      />

      <details className="rounded-2xl border border-line bg-surface shadow-soft">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <Palette size={16} className="text-brand" /> Create Creative
            Deliverable
          </div>
          <span className="rounded-xl bg-brand px-3.5 py-1.5 text-xs font-medium text-[#080808]">
            + New Deliverable
          </span>
        </summary>
        <form
          action={createContentItem}
          className="grid gap-4 border-t border-line p-5 md:grid-cols-3"
        >
          <div>
            <FieldLabel>Title *</FieldLabel>
            <Input
              name="title"
              required
              placeholder="e.g. Launch Reel — 15s Product Teaser"
            />
          </div>
          <div>
            <FieldLabel>Content Type</FieldLabel>
            <Select name="content_type" defaultValue="social_post">
              {CONTENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Publishing Platform</FieldLabel>
            <Select name="platform" defaultValue="Instagram">
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Client</FieldLabel>
            <Select name="client_id" defaultValue="">
              <option value="">Select client</option>
              {(clientsRes.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Project</FieldLabel>
            <Select name="project_id" defaultValue="">
              <option value="">Select project</option>
              {(projectsRes.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Publish Date</FieldLabel>
            <Input name="publish_date" type="date" />
          </div>
          <div>
            <FieldLabel>Designer</FieldLabel>
            <Select name="designer_id" defaultValue="">
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Copywriter</FieldLabel>
            <Select name="copywriter_id" defaultValue="">
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Asset Preview URL (image/video)</FieldLabel>
            <Input name="asset_url" type="url" placeholder="https://..." />
          </div>
          <div className="md:col-span-2">
            <FieldLabel>Caption / Copy</FieldLabel>
            <Textarea
              name="caption"
              rows={2}
              placeholder="Write post caption or video hook..."
            />
          </div>
          <div>
            <FieldLabel>Hashtags</FieldLabel>
            <Textarea
              name="hashtags"
              rows={2}
              placeholder="#TRUVO #DigitalAgency #Branding"
            />
          </div>
          <div className="flex justify-end md:col-span-3">
            <ParticleButton
              type="submit"
              pendingLabel="Saving..."
              successLabel="Saved"
            >
              Save Deliverable
            </ParticleButton>
          </div>
        </form>
      </details>

      {items.length === 0 ? (
        <EmptyState
          title="Creative Studio is empty"
          description="Add your first reel, social post, poster, or ad deliverable to start tracking production and copy."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const isImg =
              item.asset_url &&
              /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(item.asset_url);
            return (
              <Card
                key={item.id}
                className="flex flex-col justify-between overflow-hidden"
              >
                {isImg && (
                  <div className="h-40 w-full overflow-hidden border-b border-line bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.asset_url!}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[12px] font-medium text-brand">
                        {item.platform} ·{" "}
                        {item.content_type.replaceAll("_", " ")} · v
                        {item.version}
                      </div>
                      <h3 className="mt-1 text-sm font-medium text-ink">
                        {item.title}
                      </h3>
                    </div>
                    <StatusPill value={item.status} />
                  </div>
                  {item.caption && (
                    <p className="mt-2.5 line-clamp-3 text-xs leading-5 text-muted">
                      {item.caption}
                    </p>
                  )}
                  {item.hashtags && (
                    <p className="mt-1.5 text-[11px] font-semibold text-brand">
                      {item.hashtags}
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
                    <span>Publish: {item.publish_date ?? "Unscheduled"}</span>
                    <div className="flex items-center gap-1.5">
                      {item.status !== "approved" && (
                        <form
                          action={updateContentStatus.bind(
                            null,
                            item.id,
                            item.status === "draft"
                              ? "internal_review"
                              : item.status === "internal_review"
                                ? "client_review"
                                : "approved",
                          )}
                        >
                          <SubmitButton
                            size="sm"
                            pendingText="Updating..."
                            className="h-7 px-2.5 text-[10px]"
                          >
                            Advance →
                          </SubmitButton>
                        </form>
                      )}
                      <form action={deleteContentItem.bind(null, item.id)}>
                        <SubmitButton
                          variant="ghost"
                          size="icon"
                          pendingText=""
                          aria-label={`Delete deliverable ${item.title}`}
                          title="Delete deliverable"
                          className="h-7 w-7 text-muted hover:text-brand"
                        >
                          <Trash2 size={13} />
                        </SubmitButton>
                      </form>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
