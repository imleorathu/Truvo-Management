import { createRecord } from "@/lib/actions";
import type { ModuleField } from "@/lib/modules";
import { FieldLabel } from "@/components/ui";

export function CreateRecordForm({
  section,
  fields,
}: {
  section: string;
  fields: ModuleField[];
}) {
  if (!fields.length) return null;
  return (
    <details className="group rounded-2xl border border-line bg-surface shadow-soft">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
        <div>
          <div className="text-sm font-bold text-ink">Create new record</div>
          <div className="mt-0.5 text-xs text-muted">
            Add an item to this workspace module
          </div>
        </div>
        <span className="rounded-xl bg-brand px-3.5 py-2 text-xs font-medium text-[#080808] hover:bg-brand-hover">
          + Add new
        </span>
      </summary>
      <form
        action={createRecord.bind(null, section)}
        className="grid gap-4 border-t border-line px-5 py-5 md:grid-cols-2"
      >
        {fields.map((field) => (
          <div
            key={field.name}
            className={field.type === "textarea" ? "md:col-span-2" : ""}
          >
            <FieldLabel>
              {field.label}
              {field.required ? " *" : ""}
            </FieldLabel>
            {field.type === "textarea" ? (
              <textarea
                name={field.name}
                required={field.required}
                rows={3}
                placeholder={field.placeholder ?? field.label}
                className="w-full rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand"
              />
            ) : field.type === "select" ? (
              <select
                name={field.name}
                required={field.required}
                defaultValue=""
                className="w-full rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-sm capitalize text-ink outline-none focus:border-brand"
              >
                <option value="" disabled>
                  Select {field.label.toLowerCase()}
                </option>
                {field.options?.map((o) => (
                  <option key={o} value={o}>
                    {o.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            ) : field.type === "checkbox" ? (
              <label className="flex h-10 items-center gap-2 text-sm text-ink">
                <input
                  name={field.name}
                  type="checkbox"
                  className="h-4 w-4 accent-[#FA3002]"
                />{" "}
                Enabled
              </label>
            ) : (
              <input
                name={field.name}
                type={field.type ?? "text"}
                required={field.required}
                step={field.type === "number" ? "0.01" : undefined}
                placeholder={field.placeholder ?? field.label}
                className="w-full rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand"
              />
            )}
          </div>
        ))}
        <div className="flex items-center justify-end gap-2 md:col-span-2">
          <button
            type="reset"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-muted hover:bg-surface-muted"
          >
            Clear
          </button>
          <button className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-[#080808] hover:bg-brand-hover">
            Save record
          </button>
        </div>
      </form>
    </details>
  );
}
