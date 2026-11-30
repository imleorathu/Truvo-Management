"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { UploadCloud, File, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Input, Select } from "@/components/ui";

export function FileUploader({
  organizationId,
  userId,
  clients = [],
  projects = [],
  departments = [],
}: {
  organizationId: string;
  userId: string;
  clients?: { id: string; name: string }[];
  projects?: { id: string; title: string }[];
  departments?: { id: string; name: string }[];
}) {
  const [busy, setBusy] = useState(false);
  const [folder, setFolder] = useState("general");
  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [tags, setTags] = useState("");

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast.error("File must be 25 MB or smaller.");
      return;
    }
    const allowedMime = [
      "application/pdf",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];
    const isAllowedType =
      file.type.startsWith("image/") ||
      file.type.startsWith("video/") ||
      allowedMime.includes(file.type);
    if (!isAllowedType) {
      toast.error("Unsupported file type. Upload images, videos, PDF, Word, Excel, or text files.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const safe = file.name
        .replace(/\.\.+/g, ".")
        .replace(/[^a-zA-Z0-9._-]/g, "-")
        .replace(/^\.+/, "")
        .slice(0, 120) || "file";
      const path = `${organizationId}/${userId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage
        .from("truvo-files")
        .upload(path, file, { upsert: false, contentType: file.type });
      if (upErr) throw upErr;

      const parsedTags = tags
        ? tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];

      const { error: dbErr } = await supabase.from("project_files").insert({
        organization_id: organizationId,
        client_id: clientId || null,
        project_id: projectId || null,
        department_id: departmentId || null,
        folder,
        tags: parsedTags,
        file_name: file.name,
        storage_path: path,
        mime_type: file.type,
        uploaded_by: userId,
      });
      if (dbErr) {
        // Roll back storage object so failed DB writes do not leave orphaned files
        await supabase.storage.from("truvo-files").remove([path]);
        throw dbErr;
      }

      toast.success("File uploaded to TRUVO private storage.");
      window.location.reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-dashed border-brand/50 bg-surface p-5 shadow-soft">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-brand/12 p-3 text-brand">
            <UploadCloud size={20} />
          </div>
          <div>
            <div className="text-sm font-medium text-ink">Upload file to private storage</div>
            <div className="mt-0.5 text-xs text-muted">
              Images, videos, PDFs & documents · Max 25 MB · Organization-isolated bucket
            </div>
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-medium text-[#080808] hover:bg-brand-hover">
          {busy ? <Loader2 className="animate-spin" size={15} /> : <File size={15} />}
          {busy ? "Uploading..." : "Choose file"}
          <input type="file" className="hidden" onChange={upload} disabled={busy} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Select value={folder} onChange={(e) => setFolder(e.target.value)} className="h-9 py-1 text-xs">
          <option value="general">Folder: General</option>
          <option value="brand">Folder: Brand Assets</option>
          <option value="deliverables">Folder: Deliverables</option>
          <option value="contracts">Folder: Contracts</option>
          <option value="raw_media">Folder: Raw Media</option>
        </Select>
        <Select value={clientId} onChange={(e) => setClientId(e.target.value)} className="h-9 py-1 text-xs">
          <option value="">Client: None</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-9 py-1 text-xs">
          <option value="">Project: None</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </Select>
        <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="h-9 py-1 text-xs">
          <option value="">Department: None</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Tags: logo, final" className="h-9 text-xs" />
      </div>
    </div>
  );
}
