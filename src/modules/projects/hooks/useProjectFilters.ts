"use client";

import { useMemo, useState } from "react";
import type {
  ProjectOption,
  ProjectRecord,
  ProjectViewMode,
} from "../types/project.types";

export function useProjectFilters(
  projects: ProjectRecord[],
  clients: ProjectOption[]
) {
  const [view, setView] = useState<ProjectViewMode>("kanban");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const clientMap = useMemo(
    () => Object.fromEntries(clients.map((c) => [c.id, c.name])),
    [clients]
  );

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (!showArchived && (p.archived || p.status === "archived")) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.client_id
          ? (clientMap[p.client_id] ?? "").toLowerCase().includes(q)
          : false)
      );
    });
  }, [projects, showArchived, query, clientMap]);

  return {
    view,
    setView,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    clientMap,
    filteredProjects,
  };
}
