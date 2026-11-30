"use client";

import { useMemo, useState } from "react";
import { StatusPill } from "@/components/ui";
import { format } from "date-fns";
import { ArrowUpDown, Search } from "lucide-react";

function display(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return format(d, value.includes("T") ? "dd MMM yyyy, HH:mm" : "dd MMM yyyy");
    }
  }
  if (typeof value === "string" && value.length > 48) {
    return value.slice(0, 45) + "...";
  }
  return String(value);
}

export function ModuleTable({
  columns,
  rows,
  empty,
}: {
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
  empty: string;
}) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<string>(columns[0]?.key ?? "");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter((r) =>
          columns.some((c) => String(r[c.key] ?? "").toLowerCase().includes(q))
        )
      : rows;
    if (!sortKey) return list;
    return [...list].sort((a, b) => {
      const av = String(a[sortKey] ?? "");
      const bv = String(b[sortKey] ?? "");
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [rows, columns, query, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function handleSort(key: string) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  return (
    <div className="studio-card overflow-hidden rounded-[14px]">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2">
          <div className="text-[14px] font-medium text-ink">Records</div>
          <span className="font-mono text-[12px] tabular-nums text-muted">
            {filtered.length} of {rows.length}
          </span>
        </div>
        <div className="relative w-full sm:w-60">
          <Search
            size={16}
            strokeWidth={1.5}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter"
            className="h-9 w-full rounded-[8px] border border-line bg-surface pl-9 pr-3 text-[13px] text-ink outline-none placeholder:text-muted focus:border-ink/40"
          />
        </div>
      </div>
      {paged.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-10 w-14 items-center justify-center rounded-[8px] bg-[#080808] p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/truvo-mark.png?v=2"
              alt="TRUVO"
              width={1024}
              height={512}
              className="h-4 w-auto object-contain select-none"
            />
          </div>
          <div className="text-[14px] font-medium text-ink">No records found</div>
          <p className="mx-auto mt-1 max-w-sm text-[13px] leading-5 text-secondary">
            {empty}
          </p>
        </div>
      ) : (
        <>
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[13px]">
              <thead className="border-b border-line bg-surface-muted/60 text-[12px] font-normal text-muted">
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className="px-5 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort(c.key)}
                        className="inline-flex items-center gap-1.5 hover:text-ink"
                      >
                        {c.label}
                        <ArrowUpDown size={12} strokeWidth={1.5} className="opacity-60" />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {paged.map((row, i) => (
                  <tr
                    key={String(row.id ?? i)}
                    className="transition-colors hover:bg-surface-muted/50"
                  >
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        className="max-w-[280px] px-5 py-3.5 text-[13px] text-secondary"
                      >
                        {["status", "priority", "enabled", "billable"].includes(c.key) ? (
                          <StatusPill value={row[c.key] as string | boolean | null} />
                        ) : (
                          <span
                            className={
                              c.key === "title" || c.key === "name" || c.key === "action"
                                ? "font-medium text-ink"
                                : ""
                            }
                          >
                            {display(row[c.key])}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[12px] text-muted">
              <span className="font-mono tabular-nums">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-[6px] border border-line px-3 py-1 font-medium text-ink hover:bg-surface-muted disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-[6px] border border-line px-3 py-1 font-medium text-ink hover:bg-surface-muted disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
