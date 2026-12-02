"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { updateTaskStatus } from "@/lib/actions";
import type { TaskRecord, TaskViewMode } from "../types/task.types";

export function useTaskBoard(initialTasks: TaskRecord[]) {
  const [tasks, setTasks] = useState<TaskRecord[]>(initialTasks);
  const [view, setView] = useState<TaskViewMode>("kanban");
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (projectFilter !== "all" && t.project_id !== projectFilter) return false;
      if (
        assigneeFilter !== "all" &&
        t.assignee_id !== assigneeFilter &&
        !(t.assignee_ids ?? []).includes(assigneeFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.tags ?? []).some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [tasks, query, projectFilter, assigneeFilter]);

  async function moveTask(taskId: string, nextStatus: string) {
    const previous = tasks;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    try {
      await updateTaskStatus(taskId, nextStatus);
      toast.success(`Task moved to ${nextStatus.replaceAll("_", " ")}`);
    } catch (err: unknown) {
      setTasks(previous);
      toast.error(
        err instanceof Error ? err.message : "Could not update task status."
      );
    }
  }

  function removeTaskOptimistic(taskId: string) {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  }

  return {
    tasks,
    filteredTasks,
    view,
    setView,
    query,
    setQuery,
    projectFilter,
    setProjectFilter,
    assigneeFilter,
    setAssigneeFilter,
    moveTask,
    removeTaskOptimistic,
  };
}
