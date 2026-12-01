"use client";

import Link from "next/link";
import { ArrowUpRight, Building2 } from "lucide-react";
import { Card, StatusPill } from "@/components/ui";
import type {
  DashboardClientRow,
  DashboardProjectRow,
} from "../types/dashboard.types";

export function ClientPortfolioWidget({
  clients,
  projects,
}: {
  clients: DashboardClientRow[];
  projects: DashboardProjectRow[];
}) {
  const activeClients = clients.filter((c) => c.status === "active");
  const projectCountByClient = new Map<string, number>();
  for (const p of projects) {
    if (p.client_id) {
      projectCountByClient.set(
        p.client_id,
        (projectCountByClient.get(p.client_id) ?? 0) + 1
      );
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Building2 size={15} className="text-brand" />
          <h2 className="text-[14px] font-medium text-ink">
            Client Accounts & Projects
          </h2>
        </div>
        <Link
          href="/clients"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline"
        >
          Clients CRM <ArrowUpRight size={13} />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 border-b border-line p-4 text-center">
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-ink">
            {activeClients.length}
          </div>
          <div className="text-[11px] text-muted">Active Clients</div>
        </div>
        <div className="rounded-[8px] bg-surface-muted/60 py-2.5">
          <div className="font-mono text-[18px] font-medium text-brand">
            {projects.length}
          </div>
          <div className="text-[11px] text-muted">Client Projects</div>
        </div>
      </div>

      <div className="divide-y divide-line">
        {clients.length === 0 ? (
          <div className="px-5 py-6 text-center text-[13px] text-muted">
            No clients assigned yet.
          </div>
        ) : (
          clients.slice(0, 5).map((client) => {
            const count = projectCountByClient.get(client.id) ?? 0;
            return (
              <Link
                key={client.id}
                href={`/clients/${client.id}`}
                className="flex items-center justify-between gap-3 px-5 py-3 text-[13px] transition-colors hover:bg-surface-muted/50"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-ink">
                    {client.name}
                  </div>
                  <div className="text-[11px] text-muted">
                    {count} active project{count === 1 ? "" : "s"}
                  </div>
                </div>
                <StatusPill value={client.status} />
              </Link>
            );
          })
        )}
      </div>
    </Card>
  );
}
