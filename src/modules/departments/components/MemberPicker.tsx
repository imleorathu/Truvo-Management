"use client";
import { useState } from "react";
import { Input, UserAvatar } from "@/components/ui";
import type { DepartmentMember } from "../types/department.types";

export function MemberPicker({
  members,
  selected,
  onChange,
  disabled = false,
  departmentId,
}: {
  members: DepartmentMember[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  departmentId?: string;
}) {
  const [search, setSearch] = useState("");
  const visible = members.filter((m) =>
    `${m.name} ${m.email}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="mb-2 text-sm font-medium text-ink">
        Department Members
      </legend>
      <div className="flex flex-wrap gap-2">
        {selected.map((id) => (
          <button
            key={id}
            type="button"
            className="rounded-full border border-line px-3 py-1 text-xs text-ink"
            onClick={() => onChange(selected.filter((s) => s !== id))}
            aria-label={`Deselect ${members.find((m) => m.id === id)?.name}`}
          >
            {members.find((m) => m.id === id)?.name} ×
          </button>
        ))}
      </div>
      <Input
        aria-label="Search members by name or email"
        placeholder="Search by name or email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="max-h-64 overflow-auto rounded-xl border border-line divide-y divide-line">
        {visible.map((m) => {
          const unavailable = Boolean(
            m.department_id && m.department_id !== departmentId,
          );
          return (
            <label
              key={m.id}
              className={`flex items-center gap-3 p-3 text-sm ${unavailable ? "opacity-60" : "cursor-pointer hover:bg-brand/5"}`}
            >
              <input
                type="checkbox"
                checked={selected.includes(m.id)}
                disabled={unavailable || disabled}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, m.id]
                      : selected.filter((id) => id !== m.id),
                  )
                }
              />
              <UserAvatar userId={m.id} src={m.avatar_url} name={m.name} email={m.email} />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-medium text-ink">
                  {m.name}
                </span>
                <span className="block break-all text-xs text-muted">
                  {m.email}
                </span>
                <span className="text-xs text-muted">
                  {m.role.replaceAll("_", " ")} ·{" "}
                  {m.department_name ?? "No department"}
                  {unavailable ? " · Remove existing assignment first" : ""}
                </span>
              </span>
            </label>
          );
        })}
        {!visible.length && (
          <p className="p-4 text-sm text-muted">No matching members.</p>
        )}
      </div>
      <p className="text-xs text-muted">
        {selected.length} selected. Each user belongs to one department in this
        workspace.
      </p>
    </fieldset>
  );
}
