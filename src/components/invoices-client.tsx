"use client";

import { useState } from "react";
import { createInvoice, recordPayment, updateInvoiceStatus } from "@/lib/actions";
import { Button, Card, EmptyState, FieldLabel, Input, ParticleButton, Select, StatusPill, SubmitButton, Textarea } from "@/components/ui";
import { Plus, Printer, CreditCard, X } from "lucide-react";
import { toast } from "sonner";
import { TruvoLogo } from "@/components/brand/truvo-logo";
import { formatNumberStable, getLocalWorkDate } from "@/utils";

type InvoiceRow = {
  id: string;
  invoice_number: string;
  amount: number;
  currency: string;
  tax_rate: number;
  discount_amount: number;
  status: string;
  issued_at: string | null;
  due_date: string | null;
  notes: string | null;
  client_name: string | null;
  paid_total: number;
};

export function InvoicesClient({
  invoices,
  clients,
  projects,
  organizationName,
  openNewDefault = false,
}: {
  invoices: InvoiceRow[];
  clients: { id: string; name: string }[];
  projects: { id: string; title: string }[];
  organizationName: string;
  openNewDefault?: boolean;
}) {
  const [showCreate, setShowCreate] = useState(openNewDefault);
  const [payInvoice, setPayInvoice] = useState<InvoiceRow | null>(null);
  const [printInvoice, setPrintInvoice] = useState<InvoiceRow | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus size={14} /> {showCreate ? "Close" : "Create Invoice"}
        </Button>
      </div>

      {showCreate && (
        <Card className="p-6">
          <h3 className="text-sm font-medium text-ink">Create Client Invoice</h3>
          <form
            action={async (fd) => {
              try {
                await createInvoice(fd);
                toast.success("Invoice created.");
                setShowCreate(false);
              } catch (e: unknown) {
                toast.error(e instanceof Error ? e.message : "Failed to create invoice.");
              }
            }}
            className="mt-4 grid gap-4 md:grid-cols-3"
          >
            <div><FieldLabel>Invoice Number *</FieldLabel><Input name="invoice_number" required defaultValue={`TRV-${getLocalWorkDate().slice(0, 4)}-${String(invoices.length + 1).padStart(3, "0")}`} /></div>
            <div>
              <FieldLabel>Client</FieldLabel>
              <Select name="client_id" defaultValue="">
                <option value="">Select client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel>Project (optional)</FieldLabel>
              <Select name="project_id" defaultValue="">
                <option value="">None</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
            </div>
            <div><FieldLabel>Subtotal / Amount *</FieldLabel><Input name="amount" type="number" step="0.01" required placeholder="150000" /></div>
            <div>
              <FieldLabel>Currency</FieldLabel>
              <Select name="currency" defaultValue="LKR">
                <option value="LKR">LKR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <Select name="status" defaultValue="sent">
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="partially_paid">Partially Paid</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </Select>
            </div>
            <div><FieldLabel>Tax Rate (%)</FieldLabel><Input name="tax_rate" type="number" step="0.1" defaultValue="0" /></div>
            <div><FieldLabel>Discount Amount</FieldLabel><Input name="discount_amount" type="number" step="0.01" defaultValue="0" /></div>
            <div><FieldLabel>Due Date</FieldLabel><Input name="due_date" type="date" /></div>
            <div className="md:col-span-3"><FieldLabel>Invoice Line Items / Notes</FieldLabel><Textarea name="notes" rows={2} placeholder="Monthly retainer deliverables, bank transfer details..." /></div>
            <div className="flex justify-end gap-2 md:col-span-3">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <SubmitButton pendingText="Issuing invoice...">Issue Invoice</SubmitButton>
            </div>
          </form>
        </Card>
      )}

      {invoices.length === 0 ? (
        <EmptyState
          title="No invoices created yet"
          description="Create branded client invoices with tax, discounts, payment recording, and PDF print export."
          action={<Button size="sm" onClick={() => setShowCreate(true)}><Plus size={14} /> Create Invoice</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-surface-muted text-[12px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3.5">Invoice #</th>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">Paid / Balance</th>
                  <th className="px-5 py-3.5">Due Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((inv) => {
                  const netTotal = Number(inv.amount) * (1 + Number(inv.tax_rate ?? 0) / 100) - Number(inv.discount_amount ?? 0);
                  const balance = Math.max(0, netTotal - inv.paid_total);
                  return (
                    <tr key={inv.id} className="hover:bg-surface-muted/60">
                      <td className="px-5 py-3.5 font-medium text-ink">{inv.invoice_number}</td>
                      <td className="px-5 py-3.5 text-ink">{inv.client_name ?? "—"}</td>
                      <td className="px-5 py-3.5 font-bold text-ink">{inv.currency} {formatNumberStable(Math.round(netTotal))}</td>
                      <td className="px-5 py-3.5 text-muted">
                        Paid {formatNumberStable(inv.paid_total)} · Due <b className="text-brand">{formatNumberStable(Math.round(balance))}</b>
                      </td>
                      <td className="px-5 py-3.5 text-muted">{inv.due_date ?? "—"}</td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Status for invoice ${inv.invoice_number}`}
                          value={inv.status}
                          onChange={(e) => updateInvoiceStatus(inv.id, e.target.value).then(() => toast.success("Invoice status updated"))}
                          className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-ink"
                        >
                          {["draft", "sent", "partially_paid", "paid", "overdue", "void"].map((s) => (
                            <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => setPayInvoice(inv)}>
                            <CreditCard size={12} /> Pay
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => setPrintInvoice(inv)}>
                            <Printer size={12} /> PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Record Payment Modal */}
      {payInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/55 p-4 backdrop-blur-[6px]">
          <Card className="w-full max-w-md p-6 shadow-[0_24px_64px_rgba(8,8,8,0.28)]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-ink">Record Payment · {payInvoice.invoice_number}</h3>
              <button onClick={() => setPayInvoice(null)}><X size={16} /></button>
            </div>
            <form
              action={async (fd) => {
                try {
                  await recordPayment(payInvoice.id, fd);
                  toast.success("Payment recorded.");
                  setPayInvoice(null);
                } catch (e: unknown) {
                  toast.error(e instanceof Error ? e.message : "Failed.");
                }
              }}
              className="mt-4 space-y-3"
            >
              <input type="hidden" name="currency" value={payInvoice.currency} />
              <div><FieldLabel>Amount ({payInvoice.currency}) *</FieldLabel><Input name="amount" type="number" step="0.01" required defaultValue={payInvoice.amount} /></div>
              <div>
                <FieldLabel>Payment Method</FieldLabel>
                <Select name="payment_method" defaultValue="bank_transfer">
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                </Select>
              </div>
              <div><FieldLabel>Reference</FieldLabel><Input name="reference" placeholder="Bank slip / transaction ID" /></div>
              <div><FieldLabel>Payment Date</FieldLabel><Input name="paid_at" type="date" defaultValue={getLocalWorkDate()} /></div>
              <ParticleButton type="submit" className="w-full" pendingLabel="Saving..." successLabel="Saved">Save Payment</ParticleButton>
            </form>
          </Card>
        </div>
      )}

      {/* Printable TRUVO PDF Invoice Preview */}
      {printInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/60 p-4 backdrop-blur-[6px]">
          <div className="w-full max-w-2xl rounded-[24px] bg-white p-8 text-[#080808] shadow-[0_28px_80px_rgba(8,8,8,0.34)]">
            <div className="flex items-start justify-between border-b-2 border-[#080808] pb-5">
              <div>
                <TruvoLogo variant="full" surface="light" size="sm" />
                <div className="mt-2 text-[12px] font-normal tracking-widest text-[#FA3002]">
                  {organizationName} · Official Tax Invoice
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="text-base font-medium">{printInvoice.invoice_number}</div>
                <div>Issued: {printInvoice.issued_at ?? "—"}</div>
                <div>Due: {printInvoice.due_date ?? "—"}</div>
              </div>
            </div>
            <div className="mt-6 flex justify-between text-xs">
              <div>
                <div className="font-bold uppercase text-neutral-500">Billed To</div>
                <div className="mt-1 text-sm font-medium">{printInvoice.client_name ?? "Client"}</div>
              </div>
              <StatusPill value={printInvoice.status} />
            </div>
            <div className="mt-6 rounded-xl bg-[#F4F4F2] p-5 text-xs">
              <div className="flex justify-between py-1.5"><span>Subtotal</span><b>{printInvoice.currency} {Number(printInvoice.amount).toLocaleString()}</b></div>
              <div className="flex justify-between py-1.5"><span>Tax ({printInvoice.tax_rate}%)</span><b>{printInvoice.currency} {Math.round(Number(printInvoice.amount) * Number(printInvoice.tax_rate) / 100).toLocaleString()}</b></div>
              <div className="flex justify-between py-1.5"><span>Discount</span><b>- {printInvoice.currency} {Number(printInvoice.discount_amount).toLocaleString()}</b></div>
              <div className="mt-2 flex justify-between border-t border-neutral-300 pt-3 text-base font-medium">
                <span>Total Due</span>
                <span className="text-[#FA3002]">
                  {printInvoice.currency} {Math.round(Number(printInvoice.amount) * (1 + Number(printInvoice.tax_rate) / 100) - Number(printInvoice.discount_amount)).toLocaleString()}
                </span>
              </div>
            </div>
            {printInvoice.notes && <p className="mt-4 text-xs text-neutral-600">{printInvoice.notes}</p>}
            <div className="mt-6 flex justify-end gap-2 print:hidden">
              <Button variant="outline" onClick={() => setPrintInvoice(null)}>Close</Button>
              <Button onClick={() => window.print()}><Printer size={14} /> Print / Save PDF</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
