"use client";

import Link from "next/link";
import { ArrowUpRight, FileText, Receipt, Repeat, Wallet } from "lucide-react";
import { Card, StatusPill } from "@/components/ui";
import { formatCurrency, formatDateInTz } from "@/utils";
import type { DashboardFinanceSummary } from "../types/dashboard.types";

export function FinanceSummaryWidget({
  finance,
}: {
  finance: DashboardFinanceSummary | null | undefined;
}) {
  if (!finance) return null;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Wallet size={15} className="text-brand" />
          <h2 className="text-[14px] font-medium text-ink">
            Business & Finance Overview
          </h2>
        </div>
        <div className="flex items-center gap-3 text-[12px] font-medium">
          <Link href="/invoices" className="text-secondary hover:text-ink">
            Invoices
          </Link>
          <Link href="/expenses" className="text-secondary hover:text-ink">
            Expenses
          </Link>
          <Link href="/retainers" className="text-secondary hover:text-ink">
            Retainers
          </Link>
          <Link
            href="/finance"
            className="inline-flex items-center gap-1 text-brand hover:underline"
          >
            Finance <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>

      {/* Live Financial Metrics Strip */}
      <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[10px] border border-line bg-surface-muted/50 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>Collected Revenue</span>
            <Wallet size={13} className="text-brand" />
          </div>
          <div className="mt-1.5 font-mono text-[18px] font-medium tabular-nums text-ink">
            {formatCurrency(finance.totalCollected)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">
            Billed {formatCurrency(finance.totalBilled)}
          </div>
        </div>

        <div className="rounded-[10px] border border-line bg-surface-muted/50 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>Outstanding Payments</span>
            <FileText size={13} className="text-secondary" />
          </div>
          <div className="mt-1.5 font-mono text-[18px] font-medium tabular-nums text-brand">
            {formatCurrency(finance.outstandingAmount)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">
            {finance.paidInvoiceCount} paid · {finance.pendingInvoiceCount} open
          </div>
        </div>

        <div className="rounded-[10px] border border-line bg-surface-muted/50 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>Active Retainer MRR</span>
            <Repeat size={13} className="text-secondary" />
          </div>
          <div className="mt-1.5 font-mono text-[18px] font-medium tabular-nums text-ink">
            {formatCurrency(finance.activeRetainerMrr)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">
            {finance.activeRetainerCount} active package
            {finance.activeRetainerCount === 1 ? "" : "s"}
          </div>
        </div>

        <div className="rounded-[10px] border border-line bg-surface-muted/50 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span>Expenses & Net Margin</span>
            <Receipt size={13} className="text-secondary" />
          </div>
          <div className="mt-1.5 font-mono text-[18px] font-medium tabular-nums text-ink">
            {formatCurrency(finance.netMargin)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">
            Expenses: {formatCurrency(finance.totalExpenses)}
          </div>
        </div>
      </div>

      {/* Recent & Upcoming Invoices */}
      <div className="divide-y divide-line">
        {finance.recentInvoices.length === 0 ? (
          <div className="px-5 py-6 text-center text-[13px] text-muted">
            No invoices recorded yet.
          </div>
        ) : (
          finance.recentInvoices.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-3 px-5 py-3 text-[13px]"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-ink">
                  {inv.invoice_number} · {inv.client_name}
                </div>
                <div className="text-[11px] text-muted">
                  Due {inv.due_date ? formatDateInTz(inv.due_date) : "—"}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-[12px] font-medium text-ink">
                  {formatCurrency(inv.amount, inv.currency)}
                </span>
                <StatusPill value={inv.status} />
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
