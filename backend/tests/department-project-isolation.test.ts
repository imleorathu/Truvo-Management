import { describe, expect, it } from "vitest";
import { canUserAccessProject } from "../../src/modules/projects/services/project-access";
const scope = {
  role: "department_manager",
  userId: "manager",
  userDepartmentId: "development",
  project: {
    id: "project",
    manager_id: "someone-else",
    created_by: "someone-else",
    department_id: "development",
    client_id: null,
  },
  memberProjectIds: new Set<string>(),
  taskProjectIds: new Set<string>(),
  clientIds: new Set<string>(),
};
describe("Department assignment and project access remain separate", () => {
  it("does not grant access merely because a project belongs to the same department", () => {
    expect(canUserAccessProject(scope)).toBe(false);
    expect(canUserAccessProject({ ...scope, role: "member" })).toBe(false);
    expect(canUserAccessProject({ ...scope, userDepartmentId: null })).toBe(
      false,
    );
  });
  it("preserves explicit project membership and project manager access", () => {
    expect(
      canUserAccessProject({
        ...scope,
        memberProjectIds: new Set(["project"]),
      }),
    ).toBe(true);
    expect(
      canUserAccessProject({
        ...scope,
        project: { ...scope.project, manager_id: "manager" },
      }),
    ).toBe(true);
    expect(canUserAccessProject({ ...scope, role: "owner" })).toBe(true);
    expect(canUserAccessProject({ ...scope, role: "admin" })).toBe(true);
  });
  it("preserves task-based member access and denies unrelated clients", () => {
    expect(
      canUserAccessProject({
        ...scope,
        role: "member",
        taskProjectIds: new Set(["project"]),
      }),
    ).toBe(true);
    expect(canUserAccessProject({ ...scope, role: "client" })).toBe(false);
  });
});
