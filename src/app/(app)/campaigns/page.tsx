import { readOrganizationRows } from "@/services/supabase/organization-read";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Select,
  StatusPill,
  Textarea,
} from "@/components/ui";
import {
  createCampaign,
  deleteCampaign,
  updateCampaignProgress,
} from "@/lib/actions";
import { Megaphone, Plug, Trash2 } from "lucide-react";

const CHANNELS = [
  "Facebook",
  "Instagram",
  "TikTok",
  "YouTube",
  "LinkedIn",
  "Google Ads",
  "SEO",
  "Email Marketing",
  "Website",
];

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "campaigns.view");
  const supabase = await createClient();

  const [campaignsRes, clientsRes, membersRes] = await Promise.all([
    readOrganizationRows(
      ctx,
      supabase
        .from("campaigns")
        .select("*, clients(name)")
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

  const campaigns = campaignsRes.data ?? [];
  const totalBudget = campaigns.reduce(
    (acc, c) => acc + Number(c.budget ?? 0),
    0,
  );
  const activeCount = campaigns.filter((c) => c.status === "active").length;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Marketing Campaigns"
        description="Plan multi-channel agency campaigns, budgets, target audiences, KPIs, and delivery progress."
        action={
          <Link
            href="/integrations"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:border-brand hover:text-brand"
          >
            <Plug size={14} /> Ad Analytics Integrations
          </Link>
        }
      />

      {/* Campaign KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="text-[12px] font-normal text-muted">
            Total Campaigns
          </div>
          <div className="mt-2 text-2xl font-medium text-ink">
            {campaigns.length}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-[12px] font-normal text-muted">
            Active Campaigns
          </div>
          <div className="mt-2 text-2xl font-medium text-brand">
            {activeCount}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-[12px] font-normal text-muted">
            Managed Media Budget
          </div>
          <div className="mt-2 text-2xl font-medium text-ink">
            LKR {totalBudget.toLocaleString()}
          </div>
        </Card>
      </div>

      {/* Create Campaign */}
      <details
        open={sp.new === "1"}
        className="rounded-2xl border border-line bg-surface shadow-soft"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <Megaphone size={16} className="text-brand" /> Create Marketing
            Campaign
          </div>
          <span className="rounded-xl bg-brand px-3.5 py-1.5 text-xs font-medium text-[#080808]">
            + New Campaign
          </span>
        </summary>
        <form
          action={createCampaign}
          className="grid gap-4 border-t border-line p-5 md:grid-cols-3"
        >
          <div>
            <FieldLabel>Campaign Name *</FieldLabel>
            <Input
              name="name"
              required
              placeholder="e.g. Festive Season Meta + TikTok Blitz"
            />
          </div>
          <div>
            <FieldLabel>Client</FieldLabel>
            <Select name="client_id" defaultValue="">
              <option value="">Internal / TRUVO</option>
              {(clientsRes.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Campaign Lead</FieldLabel>
            <Select name="assigned_to" defaultValue="">
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel>Status</FieldLabel>
            <Select name="status" defaultValue="planning">
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
            </Select>
          </div>
          <div>
            <FieldLabel>Start Date</FieldLabel>
            <Input name="start_date" type="date" />
          </div>
          <div>
            <FieldLabel>End Date</FieldLabel>
            <Input name="end_date" type="date" />
          </div>
          <div>
            <FieldLabel>Budget (LKR)</FieldLabel>
            <Input
              name="budget"
              type="number"
              step="0.01"
              placeholder="350000"
            />
          </div>
          <div>
            <FieldLabel>Target Audience</FieldLabel>
            <Input
              name="target_audience"
              placeholder="25-44 Colombo urban shoppers"
            />
          </div>
          <div>
            <FieldLabel>Primary KPI Target</FieldLabel>
            <Input
              name="kpi_target"
              placeholder="ROAS 4.2x / 1,500 qualified leads"
            />
          </div>
          <div className="md:col-span-3">
            <FieldLabel>Marketing Channels</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((ch) => (
                <label
                  key={ch}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  <input
                    type="checkbox"
                    name="channels"
                    value={ch}
                    className="accent-[#FA3002]"
                  />{" "}
                  {ch}
                </label>
              ))}
            </div>
          </div>
          <div className="md:col-span-3">
            <FieldLabel>Objectives & Strategy</FieldLabel>
            <Textarea
              name="strategy"
              rows={2}
              placeholder="Funnel approach, creative hooks, retargeting cadence..."
            />
          </div>
          <div className="flex justify-end md:col-span-3">
            <Button type="submit">Launch Campaign</Button>
          </div>
        </form>
      </details>

      {/* Campaign Cards */}
      {campaigns.length === 0 ? (
        <EmptyState
          title="No marketing campaigns yet"
          description="Create your first multi-channel campaign to coordinate budgets, deliverables, and KPI targets."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {campaigns.map((c) => {
            const channelList: string[] =
              Array.isArray(c.channels) && c.channels.length
                ? c.channels
                : c.channel
                  ? [c.channel]
                  : [];
            const pct = Number(c.progress ?? 0);
            const primaryKpi = (c.kpis as { primary_kpi?: string } | null)
              ?.primary_kpi;
            return (
              <Card key={c.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-medium text-brand">
                      {(c.clients as { name?: string } | null)?.name ??
                        "Agency Campaign"}
                    </div>
                    <h3 className="mt-0.5 text-base font-medium text-ink">
                      {c.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill value={c.status} />
                    <form action={deleteCampaign.bind(null, c.id)}>
                      <button
                        className="rounded-lg p-1.5 text-muted hover:bg-brand/10 hover:text-brand"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </form>
                  </div>
                </div>

                {channelList.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {channelList.map((ch) => (
                      <span
                        key={ch}
                        className="rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold text-ink"
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface-muted p-3 text-xs">
                  <div>
                    <span className="text-muted">Budget:</span>{" "}
                    <b className="text-ink">
                      {c.budget
                        ? `LKR ${Number(c.budget).toLocaleString()}`
                        : "—"}
                    </b>
                  </div>
                  <div>
                    <span className="text-muted">Dates:</span>{" "}
                    <b className="text-ink">
                      {c.start_date ?? "—"} → {c.end_date ?? "—"}
                    </b>
                  </div>
                  {c.target_audience && (
                    <div className="col-span-2">
                      <span className="text-muted">Audience:</span>{" "}
                      <span className="text-ink">{c.target_audience}</span>
                    </div>
                  )}
                  {primaryKpi && (
                    <div className="col-span-2">
                      <span className="text-muted">KPI Target:</span>{" "}
                      <b className="text-brand">{primaryKpi}</b>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                    <span className="text-muted">Campaign Progress</span>
                    <span className="text-ink">{pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[
                      ["active", 25, "Activate (25%)"],
                      ["active", 60, "Mid-Flight (60%)"],
                      ["completed", 100, "Complete (100%)"],
                    ].map(([st, pr, lbl]) => (
                      <form
                        key={String(lbl)}
                        action={updateCampaignProgress.bind(
                          null,
                          c.id,
                          String(st),
                          Number(pr),
                        )}
                      >
                        <button className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold text-muted hover:border-brand hover:text-ink">
                          {lbl}
                        </button>
                      </form>
                    ))}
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
