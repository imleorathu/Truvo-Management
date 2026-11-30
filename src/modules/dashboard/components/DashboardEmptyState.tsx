"use client";

import Link from "next/link";
import { Clock, Eye, Plus } from "lucide-react";
import { Button, Card } from "@/components/ui";

export function DashboardEmptyState({
  onPreviewSample,
}: {
  onPreviewSample: () => void;
}) {
  return (
    <Card className="p-8 text-center">
      <h2 className="type-title text-[18px] font-medium text-ink">
        Workspace ready for live operations
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] text-secondary">
        Create your first project or clock in to populate project health, task deadlines, attendance, and work logs.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <Link href="/projects?new=1">
          <Button size="sm">
            <Plus size={14} /> New project
          </Button>
        </Link>
        <Link href="/attendance">
          <Button size="sm" variant="outline">
            <Clock size={14} /> Clock in
          </Button>
        </Link>
        <Button size="sm" variant="outline" onClick={onPreviewSample}>
          <Eye size={14} /> Preview sample data
        </Button>
      </div>
    </Card>
  );
}
