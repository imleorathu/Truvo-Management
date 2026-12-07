"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Database, Download, KeyRound, Laptop, Moon, Palette, Plug, ShieldCheck, Smartphone, Sun, Users } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, FieldLabel, Input, ParticleButton, StatusPill } from "@/components/ui";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { usePwaInstall } from "@/components/pwa/PwaProvider";
import { useTheme } from "@/hooks";
import { updateWorkspaceSettings } from "@/lib/actions";
import { InvitationsManager } from "./InvitationsManager";
import type { SettingsPageData, SettingsTab } from "../types/settings.types";

export function SettingsView({ data }: { data: SettingsPageData }) {
  const [tab, setTab] = useState<SettingsTab>("general");
  const { theme, setTheme } = useTheme();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const [saving, setSaving] = useState(false);

  async function handleSaveWorkspace(formData: FormData) {
    setSaving(true);
    try {
      await updateWorkspaceSettings(formData);
      toast.success("Workspace settings updated.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <SegmentedControl
        id="settings-tabs"
        value={tab}
        onChange={setTab}
        options={[
          { value: "general", label: "Workspace" },
          { value: "users", label: "Team & Access" },
          ...(data.isAdmin ? [{ value: "invitations" as const, label: "Invitations" }] : []),
          { value: "appearance", label: "Appearance" },
          { value: "security", label: "Security" },
          { value: "integrations", label: "Integrations" },
          { value: "application", label: "Application" },
        ]}
      />

      {tab === "general" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <ShieldCheck size={17} className="text-brand" /> Workspace identity
            </div>
            <form action={handleSaveWorkspace} className="mt-4 space-y-4">
              <div>
                <FieldLabel>Organization name</FieldLabel>
                <Input
                  name="organization_name"
                  defaultValue={data.organizationName}
                  disabled={!data.isAdmin}
                  required
                />
              </div>
              <div className="flex items-center justify-between text-[13px] text-secondary">
                <span>Your role</span>
                <StatusPill value={data.role} />
              </div>
              {data.isAdmin ? (
                <ParticleButton
                  type="submit"
                  size="sm"
                  disabled={saving}
                  pendingLabel="Saving..."
                  successLabel="Saved"
                >
                  Save workspace settings
                </ParticleButton>
              ) : (
                <p className="text-[12px] text-muted">
                  Only workspace owners and admins can modify organization settings.
                </p>
              )}
            </form>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <Users size={17} className="text-brand" /> Quick administration
            </div>
            <p className="mt-2 text-[13px] leading-6 text-secondary">
              Manage team invitations, fine-grained role assignments, and audit logs across your workspace.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/users"
                className="rounded-[8px] border border-line px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-surface-muted"
              >
                User management
              </Link>
              <Link
                href="/roles"
                className="rounded-[8px] border border-line px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-surface-muted"
              >
                Roles and permissions
              </Link>
              <Link
                href="/activity-logs"
                className="rounded-[8px] border border-line px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-surface-muted"
              >
                Activity logs
              </Link>
            </div>
          </Card>
        </div>
      )}

      {tab === "users" && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div className="text-[14px] font-medium text-ink">
              Workspace members ({data.members.length})
            </div>
            <Link href="/users" className="text-[13px] text-brand hover:underline">
              Invite or manage roles
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.members.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-6 py-3.5 text-[13px]">
                <div>
                  <div className="font-medium text-ink">{m.full_name}</div>
                  <div className="text-[12px] text-muted">{m.job_title ?? "Agency member"}</div>
                </div>
                <StatusPill value={m.role} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "invitations" && data.isAdmin && (
        <InvitationsManager
          actorRole={data.role}
          departments={data.departments}
          projects={data.projects}
          clients={data.clients}
        />
      )}

      {tab === "appearance" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <Palette size={17} className="text-brand" /> Theme preference
            </div>
            <p className="mt-1 text-[13px] text-secondary">
              Switch between TRUVO off-white studio light mode and obsidian dark mode.
            </p>
            <div className="mt-4 flex gap-3">
              <Button
                type="button"
                variant={theme === "light" ? "primary" : "outline"}
                size="sm"
                onClick={() => setTheme("light")}
              >
                <Sun size={14} /> Light theme
              </Button>
              <Button
                type="button"
                variant={theme === "dark" ? "primary" : "outline"}
                size="sm"
                onClick={() => setTheme("dark")}
              >
                <Moon size={14} /> Dark theme
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <Palette size={17} className="text-brand" /> Official TRUVO brand tokens
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-[10px] bg-[#080808] p-4">
              <TruvoLogo variant="full" surface="dark" size="md" />
              <TruvoLogo variant="mark" surface="dark" size="md" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
              <div className="rounded-[10px] border border-line p-3">
                <div className="h-8 rounded-[6px] bg-[#FA3002]" />
                <div className="mt-2 font-medium text-ink">TRUVO Orange</div>
                <div className="font-mono text-[11px] text-muted">#FA3002</div>
              </div>
              <div className="rounded-[10px] border border-line p-3">
                <div className="h-8 rounded-[6px] bg-[#080808]" />
                <div className="mt-2 font-medium text-ink">TRUVO Black</div>
                <div className="font-mono text-[11px] text-muted">#080808</div>
              </div>
              <div className="rounded-[10px] border border-line p-3">
                <div className="h-8 rounded-[6px] border border-line bg-[#F4F4F2]" />
                <div className="mt-2 font-medium text-ink">Off-White</div>
                <div className="font-mono text-[11px] text-muted">#F4F4F2</div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === "security" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <Database size={17} className="text-brand" /> Database and Row Level Security
            </div>
            <p className="mt-2 text-[13px] leading-6 text-secondary">
              Supabase PostgreSQL enforces organization and client-level isolation on every table and private storage bucket. Audit logs are recorded automatically.
            </p>
          </Card>
          <Card className="p-6">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <KeyRound size={17} className="text-brand" /> Environment and secrets
            </div>
            <p className="mt-2 text-[13px] leading-6 text-secondary">
              Keep secret keys (<code className="rounded bg-surface-muted px-1 py-0.5 text-ink">SUPABASE_SECRET_KEY</code> and{" "}
              <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">OPENAI_API_KEY</code>) server-side only in{" "}
              <code className="rounded bg-surface-muted px-1 py-0.5 text-ink">.env.local</code> or Cloudflare Worker Secrets.
            </p>
          </Card>
        </div>
      )}

      {tab === "integrations" && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <Plug size={16} className="text-brand" /> Connected integrations
            </div>
            <Link href="/integrations" className="text-[13px] text-brand hover:underline">
              Configure integrations
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.integrations.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-muted">
                No external integrations connected yet.
              </div>
            ) : (
              data.integrations.map((intg) => (
                <div key={intg.id} className="flex items-center justify-between px-6 py-3.5 text-[13px]">
                  <span className="font-medium capitalize text-ink">
                    {intg.provider.replaceAll("_", " ")}
                  </span>
                  <StatusPill value={intg.status} />
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === "application" && (
        <div className="space-y-5">
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                  <Laptop size={17} className="text-brand" /> Install TRUVO Desktop & Mobile App
                </div>
                <p className="mt-1 text-[13px] text-secondary">
                  Run TRUVO Agency OS as a standalone application with its own window, dock/taskbar icon, and fast static asset loading.
                </p>
              </div>
              {isInstalled ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={14} /> Installed (Standalone Mode)
                </span>
              ) : canInstall ? (
                <Button type="button" size="sm" onClick={() => void promptInstall()}>
                  <Download size={14} /> Install TRUVO App
                </Button>
              ) : (
                <span className="rounded-full border border-line bg-surface-muted px-3 py-1.5 text-[12px] text-secondary">
                  Use browser menu to install
                </span>
              )}
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <Laptop size={15} className="text-brand" /> Desktop (Windows & macOS)
              </div>
              <ul className="mt-3 space-y-2 text-[12px] leading-5 text-secondary">
                <li>
                  <strong className="text-ink">Google Chrome / Microsoft Edge:</strong> Click the install icon in the address bar (or Menu → Install TRUVO Agency OS).
                </li>
                <li>
                  <strong className="text-ink">macOS Safari (Sonoma+):</strong> Click Share → Add to Dock to launch TRUVO in a dedicated window.
                </li>
              </ul>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <Smartphone size={15} className="text-brand" /> Mobile (Android & iOS)
              </div>
              <ul className="mt-3 space-y-2 text-[12px] leading-5 text-secondary">
                <li>
                  <strong className="text-ink">Android Chrome:</strong> Tap the browser menu (⋮) → Install app / Add to Home screen.
                </li>
                <li>
                  <strong className="text-ink">iOS Safari:</strong> Tap the Share button → Add to Home Screen → Add.
                </li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
