"use client";

import { useState } from "react";
import { Building2, Calendar, Mail, X } from "lucide-react";
import { Card, Select, StatusPill } from "@/components/ui";

export interface TeamMemberCardItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  jobTitle: string | null;
  role: string;
  departmentName: string | null;
  availabilityStatus: string;
  weeklyCapacityHours: number;
  hourlyRate: number | null;
  skills: string[];
  joinedLabel: string;
}

function AvatarCircle({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl: string | null;
  size?: "md" | "lg";
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const dim = size === "lg" ? "h-16 w-16 text-[18px]" : "h-11 w-11 text-[13px]";

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        className={`${dim} shrink-0 rounded-full border border-line object-cover`}
      />
    );
  }
  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-[#080808] font-mono font-medium text-[#F4F4F2]`}
    >
      {initials || "TU"}
    </div>
  );
}

export function TeamDirectoryView({
  members,
  canViewRates,
  organizationName,
  initialMemberId,
}: {
  initialMemberId?: string;
  members: TeamMemberCardItem[];
  canViewRates: boolean;
  organizationName: string;
}) {
  const [departmentFilter, setDepartmentFilter] = useState("");
  const departmentNames = Array.from(new Set(members.map((m) => m.departmentName).filter((name): name is string => Boolean(name)))).sort();
  const [selected, setSelected] = useState<TeamMemberCardItem | null>(() => members.find((m) => m.userId === initialMemberId) ?? null);

  return (
    <>
      <Select aria-label="Filter members by department" className="mb-4 max-w-sm" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
        <option value="">All departments</option><option value="__none">No department</option>{departmentNames.map((name) => <option key={name} value={name}>{name}</option>)}
      </Select>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {members.filter((m) => !departmentFilter || (departmentFilter === "__none" ? !m.departmentName : m.departmentName === departmentFilter)).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelected(m)}
            className="text-left transition-transform hover:-translate-y-0.5 focus:outline-none"
          >
            <Card className="h-full p-5 transition-colors hover:border-ink/30">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <AvatarCircle name={m.fullName} avatarUrl={m.avatarUrl} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink">{m.fullName}</div>
                    <div className="truncate text-xs text-muted">
                      {m.jobTitle ?? m.role.replaceAll("_", " ")}
                    </div>
                  </div>
                </div>
                <StatusPill value={m.availabilityStatus} />
              </div>

              {m.bio && (
                <p className="mt-3 line-clamp-2 text-xs leading-5 text-secondary">{m.bio}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-1.5">
                <StatusPill value={m.role} />
                {m.departmentName && (
                  <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-secondary">
                    {m.departmentName}
                  </span>
                )}
                {m.skills.slice(0, 3).map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-muted"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
                <span>Capacity: {m.weeklyCapacityHours}h / week</span>
                {canViewRates ? (
                  <span>{m.hourlyRate ? `LKR ${m.hourlyRate}/hr` : "Rate not set"}</span>
                ) : (
                  <span className="text-brand">View profile →</span>
                )}
              </div>
            </Card>
          </button>
        ))}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-[16px] border border-line bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <AvatarCircle name={selected.fullName} avatarUrl={selected.avatarUrl} size="lg" />
                <div>
                  <h3 className="text-[18px] font-semibold text-ink">{selected.fullName}</h3>
                  <p className="text-[13px] text-secondary">
                    {selected.jobTitle ?? selected.role.replaceAll("_", " ")} · {organizationName}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <StatusPill value={selected.role} />
                    <StatusPill value={selected.availabilityStatus} />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-md p-1 text-muted hover:bg-surface-muted hover:text-ink"
                aria-label="Close profile"
              >
                <X size={16} />
              </button>
            </div>

            {selected.bio && (
              <div className="mt-4 rounded-[10px] border border-line bg-surface-muted/50 p-3.5 text-[13px] leading-6 text-secondary">
                {selected.bio}
              </div>
            )}

            <div className="mt-4 space-y-2 text-[13px]">
              <div className="flex items-center gap-2 text-secondary">
                <Mail size={14} className="text-muted" />
                <span className="font-mono text-[12px] text-ink">{selected.email}</span>
              </div>
              {selected.departmentName && (
                <div className="flex items-center gap-2 text-secondary">
                  <Building2 size={14} className="text-muted" />
                  <span>{selected.departmentName}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-secondary">
                <Calendar size={14} className="text-muted" />
                <span>Joined {selected.joinedLabel} · {selected.weeklyCapacityHours}h / week</span>
              </div>
            </div>

            {selected.skills.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <div className="mb-2 text-[11px] uppercase tracking-wider text-muted">Skills</div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-line bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-ink"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
