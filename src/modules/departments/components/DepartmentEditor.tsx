"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { DepartmentDialog } from "./DepartmentDialog";
import { MemberPicker } from "./MemberPicker";
import { departmentRequest } from "../services/department-client";
import type { Department, DepartmentMember } from "../types/department.types";

export function DepartmentEditor({
  department,
  members,
  canAssignManager,
  onClose,
  onSaved,
}: {
  department: Department;
  members: DepartmentMember[];
  canAssignManager: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(department.name);
  const [description, setDescription] = useState(department.description ?? "");
  const [leadId, setLeadId] = useState(department.lead_id ?? "");
  const [memberIds, setMemberIds] = useState(
    department.members.map((m) => m.id),
  );
  const [status, setStatus] = useState(department.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await departmentRequest(`/${department.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "update",
          name,
          description,
          leadId: leadId || null,
          memberIds,
          status,
        }),
      });
      toast.success("Department Updated Successfully.");
      onSaved();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Unable to Update Department.";
      setError(message);
      toast.error(message);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  return (
    <DepartmentDialog title="Edit Department" busy={saving} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <label className="block text-sm text-ink">
          Department Name *
          <Input
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={saving}
          />
        </label>
        <label className="block text-sm text-ink">
          Description
          <Textarea
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={saving}
          />
        </label>
        <label className="block text-sm text-ink">
          Department Manager
          <Select
            value={leadId}
            disabled={saving || !canAssignManager}
            onChange={(e) => {
              setLeadId(e.target.value);
              if (e.target.value)
                setMemberIds((ids) => [...new Set([...ids, e.target.value])]);
            }}
          >
            <option value="">Unassigned</option>
            {members
              .filter(
                (m) => !m.department_id || m.department_id === department.id,
              )
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
        </label>
        <MemberPicker
          members={members}
          departmentId={department.id}
          selected={memberIds}
          onChange={setMemberIds}
          disabled={saving}
        />
        <p className="text-xs text-muted">
          The selected manager remains a department member. Change or clear the
          manager before removing them.
        </p>
        <label className="block text-sm text-ink">
          Status
          <Select
            value={status}
            disabled={saving}
            onChange={(e) => setStatus(e.target.value as Department["status"])}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            loading={saving}
            loadingText="Saving Changes..."
          >
            Save Changes
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
        </div>
      </form>
    </DepartmentDialog>
  );
}
