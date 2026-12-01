import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { PageHeading } from "@/components/page-heading";
import { Card, FieldLabel, Input, ParticleButton, StatusPill } from "@/components/ui";
import { saveIntegrationConfig } from "@/lib/actions";
import { Plug } from "lucide-react";

const PROVIDERS = [
  { provider: "meta_ads", name: "Meta Ads (Facebook & Instagram)", category: "Advertising Analytics", hint: "Ad Account ID (act_...)" },
  { provider: "google_ads", name: "Google Ads", category: "Advertising Analytics", hint: "Customer ID (000-000-0000)" },
  { provider: "tiktok_ads", name: "TikTok Business Center", category: "Advertising Analytics", hint: "Advertiser ID" },
  { provider: "google_calendar", name: "Google Calendar", category: "Scheduling Sync", hint: "Calendar ID / Workspace Email" },
  { provider: "slack_webhook", name: "Slack / Webhook Alerts", category: "Notifications", hint: "Incoming Webhook URL" },
];

export default async function IntegrationsPage() {
  const ctx = await getWorkspaceContext();
  requirePermission(ctx, "integrations.manage");
  const supabase = await createClient();
  const isAdmin = ["owner", "admin"].includes(ctx.role);

  const { data: rows } = await supabase
    .from("integrations")
    .select("*")
    .eq("organization_id", ctx.organizationId);

  const byProvider = Object.fromEntries((rows ?? []).map((r) => [r.provider, r]));

  return (
    <div className="space-y-6">
      <PageHeading
        title="Integrations"
        description="Configure external advertising analytics, Google Calendar sync, and webhook endpoints. Provider OAuth tokens must be stored as server secrets."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {PROVIDERS.map((p) => {
          const saved = byProvider[p.provider];
          const cfg = (saved?.config as { account_id?: string; webhook_url?: string } | null) ?? {};
          return (
            <Card key={p.provider} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-brand/12 p-2.5 text-brand">
                    <Plug size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-ink">{p.name}</h3>
                    <div className="text-xs text-muted">{p.category}</div>
                  </div>
                </div>
                <StatusPill value={saved?.status ?? "disconnected"} />
              </div>

              <form action={saveIntegrationConfig} className="mt-4 space-y-3">
                <input type="hidden" name="provider" value={p.provider} />
                <input type="hidden" name="name" value={p.name} />
                <input type="hidden" name="category" value={p.category} />
                <div>
                  <FieldLabel>{p.hint}</FieldLabel>
                  <Input
                    name="account_id"
                    defaultValue={cfg.account_id ?? ""}
                    disabled={!isAdmin}
                    placeholder={p.hint}
                  />
                </div>
                <div>
                  <FieldLabel>Webhook / Sync Endpoint (optional)</FieldLabel>
                  <Input
                    name="webhook_url"
                    type="url"
                    defaultValue={cfg.webhook_url ?? ""}
                    disabled={!isAdmin}
                    placeholder="https://..."
                  />
                </div>
                {isAdmin && (
                  <ParticleButton size="sm" variant="outline" type="submit" pendingLabel="Saving..." successLabel="Saved">
                    Save Configuration
                  </ParticleButton>
                )}
              </form>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
