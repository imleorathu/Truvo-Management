"use client";

import { useMemo, useState } from "react";
import { createContentItem } from "@/lib/actions";
import { Button, Card, FieldLabel, Input, Select, StatusPill, SubmitButton, Textarea, cn } from "@/components/ui";
import { SegmentedControl } from "@/components/apple/segmented-control";
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus } from "lucide-react";
import { addMonths, eachDayOfInterval, endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { toast } from "sonner";
import { getLocalWorkDate } from "@/utils";

type ContentRow = {
  id: string;
  title: string;
  content_type: string;
  platform: string;
  status: string;
  publish_date: string | null;
  caption: string | null;
  hashtags: string | null;
};

export function ContentCalendarClient({
  items,
  clients,
  openNewDefault = false,
}: {
  items: ContentRow[];
  clients: { id: string; name: string }[];
  openNewDefault?: boolean;
}) {
  const todayIso = getLocalWorkDate();
  const [monthDate, setMonthDate] = useState(() => new Date(`${todayIso}T12:00:00Z`));
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(openNewDefault);

  const filtered = useMemo(
    () =>
      items.filter((i) =>
        platformFilter === "all" ? true : i.platform.toLowerCase() === platformFilter.toLowerCase()
      ),
    [items, platformFilter]
  );

  const days = useMemo(() => {
    return eachDayOfInterval({
      start: startOfMonth(monthDate),
      end: endOfMonth(monthDate),
    });
  }, [monthDate]);

  const leadingBlanks = startOfMonth(monthDate).getDay();

  async function handleCreate(formData: FormData) {
    try {
      await createContentItem(formData);
      toast.success("Content scheduled on calendar.");
      setShowCreate(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Could not schedule content.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <SegmentedControl
            id="content-calendar-view"
            value={view}
            onChange={setView}
            options={[
              { value: "calendar", label: "Calendar", icon: <CalendarDays size={14} /> },
              { value: "list", label: "List", icon: <List size={14} /> },
            ]}
          />
          {view === "calendar" && (
            <div className="flex items-center gap-1 rounded-xl border border-line bg-surface px-2 py-1 text-xs font-bold text-ink">
              <button type="button" onClick={() => setMonthDate((d) => subMonths(d, 1))} className="p-1 hover:text-brand"><ChevronLeft size={15} /></button>
              <span className="min-w-[110px] text-center">{format(monthDate, "MMMM yyyy")}</span>
              <button type="button" onClick={() => setMonthDate((d) => addMonths(d, 1))} className="p-1 hover:text-brand"><ChevronRight size={15} /></button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)} className="h-9 w-40 py-1 text-xs">
            <option value="all">All Platforms</option>
            {["Instagram", "Facebook", "TikTok", "YouTube", "LinkedIn", "Website"].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </Select>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus size={14} /> Schedule Post
          </Button>
        </div>
      </div>

      {showCreate && (
        <Card className="p-5">
          <h3 className="text-sm font-medium text-ink">Schedule Content Item</h3>
          <form action={handleCreate} className="mt-4 grid gap-3 md:grid-cols-3">
            <div><FieldLabel>Title *</FieldLabel><Input name="title" required placeholder="Post title" /></div>
            <div>
              <FieldLabel>Platform</FieldLabel>
              <Select name="platform" defaultValue="Instagram">
                {["Instagram", "Facebook", "TikTok", "YouTube", "LinkedIn", "Website"].map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
            </div>
            <div><FieldLabel>Publish Date *</FieldLabel><Input name="publish_date" type="date" required defaultValue={todayIso} /></div>
            <div>
              <FieldLabel>Client</FieldLabel>
              <Select name="client_id" defaultValue="">
                <option value="">Internal</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel>Type</FieldLabel>
              <Select name="content_type" defaultValue="social_post">
                <option value="social_post">Social Post</option>
                <option value="reel">Reel</option>
                <option value="video">Video</option>
                <option value="poster">Poster</option>
                <option value="advertisement">Advertisement</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <Select name="status" defaultValue="draft">
                <option value="draft">Draft</option>
                <option value="internal_review">Internal Review</option>
                <option value="client_review">Client Review</option>
                <option value="approved">Approved</option>
                <option value="published">Published</option>
              </Select>
            </div>
            <div className="md:col-span-3"><FieldLabel>Caption</FieldLabel><Textarea name="caption" rows={2} placeholder="Post copy..." /></div>
            <div className="flex justify-end gap-2 md:col-span-3">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <SubmitButton pendingText="Scheduling...">Schedule</SubmitButton>
            </div>
          </form>
        </Card>
      )}

      {view === "calendar" ? (
        <Card className="overflow-hidden p-4">
          <div className="grid grid-cols-7 gap-2 pb-2 text-center text-[12px] font-medium text-muted">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: leadingBlanks }).map((_, idx) => (
              <div key={`blank-${idx}`} className="min-h-[96px] rounded-xl bg-surface-muted/40" />
            ))}
            {days.map((day) => {
              const iso = format(day, "yyyy-MM-dd");
              const dayItems = filtered.filter((i) => i.publish_date === iso);
              const isToday = iso === todayIso;
              return (
                <div
                  key={iso}
                  className={cn(
                    "min-h-[96px] rounded-xl border p-2",
                    isToday ? "border-brand bg-brand/5" : "border-line bg-surface-muted/40"
                  )}
                >
                  <div className={cn("text-[11px] font-bold", isToday ? "text-brand" : "text-muted")}>
                    {format(day, "d")}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {dayItems.map((it) => (
                      <div key={it.id} className="truncate rounded-md bg-[#080808] px-1.5 py-1 text-[10px] font-bold text-[#F4F4F2] dark:bg-brand dark:text-[#080808]" title={`${it.platform}: ${it.title}`}>
                        {it.platform.slice(0, 2).toUpperCase()} · {it.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="divide-y divide-line">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted">No scheduled content items yet.</div>
          ) : (
            filtered.map((it) => (
              <div key={it.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-bold text-ink">{it.title}</div>
                  <div className="text-xs text-muted">
                    {it.platform} · {it.content_type.replaceAll("_", " ")} · Publish {it.publish_date ?? "TBD"}
                  </div>
                </div>
                <StatusPill value={it.status} />
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
}
