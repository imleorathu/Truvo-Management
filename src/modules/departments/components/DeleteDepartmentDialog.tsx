"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Input } from "@/components/ui";
import { DepartmentDialog } from "./DepartmentDialog";
import { departmentRequest } from "../services/department-client";
import type { Department } from "../types/department.types";

export function DeleteDepartmentDialog({
  department,
  onClose,
  onDeleted,
}: {
  department: Department;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || confirmation !== department.name) return;
    submitting.current = true;
    setDeleting(true);
    setError("");
    try {
      await departmentRequest(`?id=${department.id}`, { method: "DELETE" });
      toast.success("Department Deleted Successfully.");
      onDeleted();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Unable to Delete Department.";
      setError(message);
      toast.error(message);
    } finally {
      submitting.current = false;
      setDeleting(false);
    }
  }
  return (
    <DepartmentDialog
      title={`Delete ${department.name}?`}
      busy={deleting}
      onClose={onClose}
    >
      <form onSubmit={remove} className="space-y-4">
        <p className="text-sm text-secondary">
          This archives the department and removes it from department
          management. Active department assignments are cleared. User accounts,
          projects, project memberships, tasks, attendance, work logs, invoices
          and history are preserved.
        </p>
        <label className="block text-sm">
          Type <strong className="break-words">{department.name}</strong> to
          confirm
          <Input
            autoComplete="off"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            disabled={deleting}
            required
            aria-label="Confirm department name"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={deleting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            disabled={confirmation !== department.name}
            loading={deleting}
            loadingText="Deleting Department..."
          >
            Delete Department
          </Button>
        </div>
      </form>
    </DepartmentDialog>
  );
}
