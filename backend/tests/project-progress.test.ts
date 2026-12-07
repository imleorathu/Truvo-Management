import { describe, expect, it, vi } from "vitest";

vi.mock("@/services/supabase/admin", () => ({ createAdminClient: () => null }));
vi.mock("@/services/supabase/server", () => ({ createClient: async () => ({}) }));

import { computeProjectTeamCompletion } from "../../src/modules/projects/services/project-progress";

describe("computeProjectTeamCompletion", () => {
  const members = [
    { userId: "u1", fullName: "Person A", avatarUrl: null, role: "member" },
    { userId: "u2", fullName: "Person B", avatarUrl: null, role: "member" },
    { userId: "u3", fullName: "Person C", avatarUrl: null, role: "member" },
    { userId: "u4", fullName: "Person D (Unassigned)", avatarUrl: null, role: "member" },
  ];
  const lookup = new Map(members.map((m) => [m.userId, m]));

  it("separates task completion, assignment completion, and member completion without counting unassigned members as completed", () => {
    const tasks = [
      {
        id: "t1",
        title: "Shared Multi-Assignee Task",
        status: "in_progress",
        priority: "high",
        due_date: "2026-12-20",
        assignee_id: "u1",
        assignee_ids: ["u1", "u2", "u3"],
      },
      {
        id: "t2",
        title: "Solo Completed Task",
        status: "completed",
        priority: "medium",
        due_date: "2026-12-10",
        assignee_id: "u1",
        assignee_ids: ["u1"],
      },
      {
        id: "t3",
        title: "Cancelled Task",
        status: "cancelled",
        priority: "low",
        due_date: null,
        assignee_id: "u2",
        assignee_ids: ["u2"],
      },
    ];

    const completions = new Map([
      [
        "t1",
        new Map([
          ["u1", { completedAt: "2026-12-08T00:00:00Z", comment: "Done" }],
        ]),
      ],
    ]);

    const res = computeProjectTeamCompletion({
      tasks,
      projectMembers: members,
      memberLookup: lookup,
      assigneeCompletions: completions,
      todayIso: "2026-12-08",
    });

    // Cancelled task excluded => 2 eligible tasks, 1 completed (50%)
    expect(res.totalTasks).toBe(2);
    expect(res.completedTasks).toBe(1);
    expect(res.taskCompletionPct).toBe(50);

    // 4 active assignments total (t1: u1,u2,u3; t2: u1), 2 completed (t1:u1, t2:u1) => 50%
    expect(res.totalAssignments).toBe(4);
    expect(res.completedAssignments).toBe(2);
    expect(res.assignmentCompletionPct).toBe(50);

    // 4 project members: 3 with work, 1 unassigned (NOT counted as completed!)
    expect(res.totalProjectMembers).toBe(4);
    expect(res.membersWithWork).toBe(3);
    expect(res.unassignedMembers).toBe(1);
    // Person A completed all 2/2 => 1 completed member out of 3 with work (33%)
    expect(res.completedMembers).toBe(1);
    expect(res.memberCompletionPct).toBe(33);

    const personA = res.members.find((m) => m.userId === "u1");
    const personD = res.members.find((m) => m.userId === "u4");
    expect(personA?.completionPct).toBe(100);
    expect(personA?.status).toBe("completed");
    expect(personD?.status).toBe("unassigned");
  });

  it("computes exact assignmentCompletionPct for 0/2, 1/2, 2/2, 1/4, 2/4, 3/4, 4/4, and 0/0", () => {
    const cases: Array<[number, number, number]> = [
      [0, 0, 0],
      [0, 2, 0],
      [1, 2, 50],
      [2, 2, 100],
      [1, 4, 25],
      [2, 4, 50],
      [3, 4, 75],
      [4, 4, 100],
    ];
    for (const [done, total, expectedPct] of cases) {
      const assignees = Array.from({ length: total }, (_, i) => `u${i + 1}`);
      const tasks =
        total === 0
          ? []
          : [
              {
                id: "t-shared",
                title: "Shared",
                status: done === total ? "completed" : "in_progress",
                priority: "medium",
                due_date: null,
                assignee_id: assignees[0],
                assignee_ids: assignees,
              },
            ];
      const completions = new Map([
        [
          "t-shared",
          new Map(
            assignees
              .slice(0, done)
              .map((uid) => [uid, { completedAt: "2026-12-08T00:00:00Z", comment: null }]),
          ),
        ],
      ]);
      const res = computeProjectTeamCompletion({
        tasks,
        projectMembers: members,
        memberLookup: lookup,
        assigneeCompletions: completions,
        todayIso: "2026-12-08",
      });
      expect(res.completedAssignments).toBe(done);
      expect(res.totalAssignments).toBe(total);
      expect(res.assignmentCompletionPct).toBe(expectedPct);
    }
  });

  it("NEVER marks all 5 assignees as completed when only 1 completed — even if shared task.status is completed", () => {
    const fiveMembers = [
      { userId: "m1", fullName: "Ashokumar", avatarUrl: null, role: "member" },
      { userId: "m2", fullName: "Person B", avatarUrl: null, role: "member" },
      { userId: "m3", fullName: "Person C", avatarUrl: null, role: "member" },
      { userId: "m4", fullName: "Person D", avatarUrl: null, role: "member" },
      { userId: "m5", fullName: "Person E", avatarUrl: null, role: "member" },
    ];
    const fiveLookup = new Map(fiveMembers.map((m) => [m.userId, m]));
    const res = computeProjectTeamCompletion({
      tasks: [
        {
          id: "t-5",
          title: "R&D 5-Member",
          status: "completed", // legacy premature shared completion
          priority: "high",
          due_date: null,
          assignee_id: "m1",
          assignee_ids: ["m1", "m2", "m3", "m4", "m5"],
        },
      ],
      projectMembers: fiveMembers,
      memberLookup: fiveLookup,
      assigneeCompletions: new Map([
        ["t-5", new Map([["m1", { completedAt: "2026-12-08T00:00:00Z", comment: null }]])],
      ]),
      todayIso: "2026-12-08",
    });

    expect(res.completedAssignments).toBe(1);
    expect(res.totalAssignments).toBe(5);
    expect(res.assignmentCompletionPct).toBe(20);
    expect(res.completedMembers).toBe(1);
    expect(res.notStartedMembers).toBe(4);
  });
});
