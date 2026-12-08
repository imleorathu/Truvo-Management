import { describe, expect, it } from "vitest";
import { computeDashboardMetrics } from "../../src/modules/dashboard/services/dashboard-metrics.service";
import type { DashboardFilters, DashboardPayload } from "../../src/modules/dashboard/types/dashboard.types";

const baseFilters: DashboardFilters = {
  preset: "30d",
  customStart: "",
  customEnd: "",
  memberId: "all",
  projectId: "all",
  selectedKpi: "completed_tasks",
  projectTab: "all",
  taskTab: "my_tasks",
};

function makePayload(tasks: DashboardPayload["tasks"]): DashboardPayload {
  return {
    userId: "u1",
    userFullName: "Ashokumar",
    organizationName: "TRUVO",
    role: "owner",
    roleTier: "owner_admin",
    permissions: ["dashboard.view", "tasks.view", "projects.view", "team.workload.view"],
    dashboardPreset: "owner",
    todayIso: "2026-12-08",
    fetchedAt: "2026-12-08T00:00:00Z",
    isSample: false,
    projects: [
      {
        id: "p1",
        title: "Student Management",
        status: "active",
        priority: "high",
        client_id: null,
        manager_id: "u1",
        department_id: null,
        start_date: "2026-12-01",
        due_date: "2026-12-30",
        created_at: "2026-12-01T00:00:00Z",
      },
    ],
    tasks,
    myTasks: tasks,
    clients: [],
    departments: [],
    approvals: [],
    members: [
      { user_id: "u1", role: "owner", full_name: "Ashokumar", avatar_url: null, department_id: null, department_name: null, weekly_capacity_hours: 40, availability_status: "available" },
      { user_id: "u2", role: "member", full_name: "Person B", avatar_url: null, department_id: null, department_name: null, weekly_capacity_hours: 40, availability_status: "available" },
      { user_id: "u3", role: "member", full_name: "Person C", avatar_url: null, department_id: null, department_name: null, weekly_capacity_hours: 40, availability_status: "available" },
      { user_id: "u4", role: "member", full_name: "Person D", avatar_url: null, department_id: null, department_name: null, weekly_capacity_hours: 40, availability_status: "available" },
      { user_id: "u5", role: "member", full_name: "Person E", avatar_url: null, department_id: null, department_name: null, weekly_capacity_hours: 40, availability_status: "available" },
    ],
    attendance: [],
    leaves: [],
    workLogs: [],
    milestones: [],
    activities: [],
    finance: null,
  };
}

describe("Team Workload Distribution per-assignee analytics", () => {
  it("tracks completed vs open assignments per individual member on shared multi-assignee tasks", () => {
    const payload = makePayload([
      {
        id: "t1",
        project_id: "p1",
        title: "R&D",
        status: "in_progress",
        priority: "high",
        assignee_id: "u1",
        assignee_ids: ["u1", "u2", "u3", "u4", "u5"],
        completed_assignee_ids: ["u1", "u4"], // 2 of 5 completed individually
        reviewer_id: null,
        due_date: "2026-12-20",
        estimated_hours: 4,
        created_at: "2026-12-06T00:00:00Z",
        updated_at: "2026-12-08T00:00:00Z",
      },
      {
        id: "t2",
        project_id: "p1",
        title: "Follow-up",
        status: "todo",
        priority: "medium",
        assignee_id: "u1",
        assignee_ids: ["u1"],
        completed_assignee_ids: [],
        reviewer_id: null,
        due_date: "2026-12-25",
        estimated_hours: 2,
        created_at: "2026-12-07T00:00:00Z",
        updated_at: "2026-12-07T00:00:00Z",
      },
    ]);

    const metrics = computeDashboardMetrics(payload, baseFilters);
    const byId = Object.fromEntries(metrics.workload.map((w) => [w.userId, w]));

    // Ashokumar: 1 completed (R&D), 1 open (Follow-up)
    expect(byId.u1.completedTasks).toBe(1);
    expect(byId.u1.assignedTasks).toBe(1);

    // Person D: 1 completed (R&D), 0 open — still included in workload!
    expect(byId.u4.completedTasks).toBe(1);
    expect(byId.u4.assignedTasks).toBe(0);

    // Persons B, C, E: 0 completed, 1 open
    expect(byId.u2.completedTasks).toBe(0);
    expect(byId.u2.assignedTasks).toBe(1);
    expect(byId.u3.completedTasks).toBe(0);
    expect(byId.u3.assignedTasks).toBe(1);
    expect(byId.u5.completedTasks).toBe(0);
    expect(byId.u5.assignedTasks).toBe(1);
  });
});
