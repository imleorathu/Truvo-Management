"use client";

import { useMemo, useState } from "react";
import { createCalendarEvent, deleteCalendarEvent } from "@/lib/actions";
import { Button, Card, FieldLabel, Input, ParticleButton, Select, StatusPill, Textarea, cn } from "@/components/ui";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { toast } from "sonner";
import { getLocalWorkDate } from "@/utils";

export type UnifiedCalendarItem = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: string;
  source: "event" | "task" | "milestone" | "content" | "leave" | "campaign";
  deletable?: boolean;
};

type ViewMode = "monthly" | "weekly" | "daily" | "agenda";

export function CalendarWorkspace({
  items,
  clients,
  projects,
}: {
  items: UnifiedCalendarItem[];
  clients: { id: string; name: string }[];
  projects: { id: string; title: string }[];
}) {
  const todayIso = getLocalWorkDate();
  const [view, setView] = useState<ViewMode>("monthly");
  const [anchor, setAnchor] = useState(() => new Date(`${todayIso}T12:00:00Z`));
  const [typeFilter, setTypeFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);

  const filtered = useMemo(
    () => (typeFilter === "all" ? items : items.filter((i) => i.source === typeFilter)),
    [items, typeFilter]
  );

  const monthDays = useMemo(
    () => eachDayOfInterval({ start: startOfMonth(anchor), end: endOfMonth(anchor) }),
    [anchor]
  );
  const weekDays = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(anchor, { weekStartsOn: 1 }),
        end: endOfWeek(anchor, { weekStartsOn: 1 }),
      }),
    [anchor]
  );

  async function handleCreate(formData: FormData) {
    try {
      await createCalendarEvent(formData);
      toast.success("Calendar event scheduled.");
      setShowCreate(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save event.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            id="calendar-view"
            value={view}
            onChange={setView}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "weekly", label: "Weekly" },
              { value: "daily", label: "Daily" },
              { value: "agenda", label: "Agenda" },
            ]}
          />

          <div className="flex items-center gap-1 rounded-xl border border-line bg-surface px-2 py-1 text-xs font-bold text-ink">
            <button
              type="button"
              onClick={() =>
                setAnchor((d) =>
                  view === "monthly" ? subMonths(d, 1) : addDays(d, view === "weekly" ? -7 : -1)
                )
              }
              className="p-1 hover:text-brand"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="min-w-[130px] text-center">
              {view === "monthly"
                ? format(anchor, "MMMM yyyy")
                : view === "daily"
                ? format(anchor, "dd MMM yyyy")
                : `Week of ${format(weekDays[0], "dd MMM")}`}
            </span>
            <button
              type="button"
              onClick={() =>
                setAnchor((d) =>
                  view === "monthly" ? addMonths(d, 1) : addDays(d, view === "weekly" ? 7 : 1)
                )
              }
              className="p-1 hover:text-brand"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-9 w-44 py-1 text-xs">
            <option value="all">All Sources</option>
            <option value="event">Meetings & Events</option>
            <option value="task">Task Deadlines</option>
            <option value="milestone">Milestones</option>
            <option value="content">Content Publishing</option>
            <option value="campaign">Campaign Launches</option>
            <option value="leave">Employee Leave</option>
          </Select>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus size={14} /> Schedule Event
          </Button>
        </div>
      </div>

      {showCreate && (
        <Card className="p-5">
          <h3 className="text-sm font-medium text-ink">Schedule Calendar Event</h3>
          <form action={handleCreate} className="mt-4 grid gap-3 md:grid-cols-3">
            <div><FieldLabel>Event Title *</FieldLabel><Input name="title" required placeholder="e.g. Client Strategy Kickoff" /></div>
            <div>
              <FieldLabel>Event Type</FieldLabel>
              <Select name="event_type" defaultValue="client_meeting">
                <option value="client_meeting">Client Meeting</option>
                <option value="internal">Internal Meeting</option>
                <option value="launch">Campaign Launch</option>
                <option value="review">Creative Review</option>
                <option value="deadline">Deadline</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Recurring</FieldLabel>
              <Select name="recurring_rule" defaultValue="">
                <option value="">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Bi-weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </div>
            <div><FieldLabel>Starts At *</FieldLabel><Input name="starts_at" type="datetime-local" required /></div>
            <div><FieldLabel>Ends At</FieldLabel><Input name="ends_at" type="datetime-local" /></div>
            <div>
              <FieldLabel>Client</FieldLabel>
              <Select name="client_id" defaultValue="">
                <option value="">None</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel>Project</FieldLabel>
              <Select name="project_id" defaultValue="">
                <option value="">None</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
            </div>
            <div className="md:col-span-2"><FieldLabel>Agenda / Notes</FieldLabel><Textarea name="description" rows={1} placeholder="Meeting link or agenda..." /></div>
            <div className="flex justify-end gap-2 md:col-span-3">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <ParticleButton type="submit" pendingLabel="Saving..." successLabel="Saved">Save Event</ParticleButton>
            </div>
          </form>
        </Card>
      )}

      {view === "monthly" && (
        <Card className="p-4">
          <div className="grid grid-cols-7 gap-2 pb-2 text-center text-[12px] font-medium text-muted">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: startOfMonth(anchor).getDay() }).map((_, i) => (
              <div key={`b-${i}`} className="min-h-[92px] rounded-xl bg-surface-muted/40" />
            ))}
            {monthDays.map((day) => {
              const iso = format(day, "yyyy-MM-dd");
              const dayItems = filtered.filter((i) => i.date === iso);
              const isToday = iso === todayIso;
              return (
                <div key={iso} className={cn("min-h-[92px] rounded-xl border p-2", isToday ? "border-brand bg-brand/5" : "border-line bg-surface-muted/40")}>
                  <div className={cn("text-[11px] font-bold", isToday ? "text-brand" : "text-muted")}>{format(day, "d")}</div>
                  <div className="mt-1 space-y-1">
                    {dayItems.slice(0, 3).map((it) => (
                      <div key={`${it.source}-${it.id}`} className="truncate rounded-md bg-[#080808] px-1.5 py-0.5 text-[10px] font-bold text-[#F4F4F2] dark:bg-brand dark:text-[#080808]" title={it.title}>
                        {it.title}
                      </div>
                    ))}
                    {dayItems.length > 3 && <div className="text-[10px] font-bold text-brand">+{dayItems.length - 3} more</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {view === "weekly" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const iso = format(day, "yyyy-MM-dd");
            const dayItems = filtered.filter((i) => i.date === iso);
            return (
              <Card key={iso} className="min-h-[260px] p-3">
                <div className="border-b border-line pb-2 text-xs font-medium text-ink">
                  {format(day, "EEE dd")}
                </div>
                <div className="mt-2.5 space-y-2">
                  {dayItems.length === 0 ? (
                    <div className="text-[11px] text-muted">No items</div>
                  ) : (
                    dayItems.map((it) => (
                      <div key={`${it.source}-${it.id}`} className="rounded-lg border border-line bg-surface-muted p-2 text-[11px]">
                        <div className="font-bold text-ink">{it.title}</div>
                        <div className="mt-0.5 text-[10px] capitalize text-brand">{it.type.replaceAll("_", " ")}</div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {(view === "daily" || view === "agenda") && (
        <Card className="divide-y divide-line">
          {(() => {
            const list =
              view === "daily"
                ? filtered.filter((i) => i.date === format(anchor, "yyyy-MM-dd"))
                : [...filtered].sort((a, b) => a.date.localeCompare(b.date));
            if (list.length === 0) {
              return <div className="p-10 text-center text-xs text-muted">No scheduled items in this view.</div>;
            }
            return list.map((it) => (
              <div key={`${it.source}-${it.id}`} className="flex items-center justify-between gap-3 px-5 py-4 text-xs">
                <div>
                  <div className="font-bold text-ink">{it.title}</div>
                  <div className="mt-0.5 text-muted">{it.date} · {it.source}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill value={it.type} />
                  {it.deletable && (
                    <button
                      type="button"
                      onClick={() => deleteCalendarEvent(it.id).then(() => toast.success("Event removed"))}
                      className="rounded-lg p-1.5 text-muted hover:text-brand"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ));
          })()}
        </Card>
      )}
    </div>
  );
}
