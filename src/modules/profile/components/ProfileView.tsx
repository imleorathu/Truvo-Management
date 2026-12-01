"use client";

import { useRef, useState } from "react";
import { format } from "date-fns";
import { Camera, KeyRound, Moon, Sun, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, FieldLabel, Input, ParticleButton, Select, StatusPill, Textarea } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { useTheme } from "@/hooks";
import { createClient } from "@/services/supabase/client";
import { updateMyProfile } from "@/lib/actions";
import { formatMinutes } from "@/utils";
import type { ProfilePageData } from "../types/profile.types";

export function ProfileView({ data }: { data: ProfilePageData }) {
  const { profile, departments, recentActivity, stats } = data;
  const { theme, setTheme } = useTheme();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initials = profile.full_name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function handleSelectPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, and WEBP images are supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile photo must be 5 MB or smaller.");
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadPhoto() {
    if (!selectedFile) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      const res = await fetch("/api/v1/profile/avatar", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? "Could not upload profile photo.");
        return;
      }
      setAvatarUrl(body.avatarUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Profile photo updated.");
    } catch {
      toast.error("Network error uploading photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemovePhoto() {
    setRemovingPhoto(true);
    try {
      const res = await fetch("/api/v1/profile/avatar", { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? "Could not remove photo.");
        return;
      }
      setAvatarUrl(null);
      setPreviewUrl(null);
      setSelectedFile(null);
      toast.success("Profile photo removed.");
    } catch {
      toast.error("Network error removing photo.");
    } finally {
      setRemovingPhoto(false);
    }
  }

  async function handleSaveProfile(formData: FormData) {
    setSavingProfile(true);
    try {
      await updateMyProfile(formData);
      toast.success("Profile updated.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Password update failed.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Profile Overview Banner with Photo Upload */}
      <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            {previewUrl || avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl ?? avatarUrl ?? ""}
                alt={profile.full_name}
                className="h-16 w-16 shrink-0 rounded-full border border-line object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#080808] font-mono text-[20px] font-medium text-[#F4F4F2]">
                {initials || "TU"}
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Change profile photo"
              aria-label="Change profile photo"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-sm hover:bg-surface-muted"
            >
              <Camera size={13} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelectPhoto}
              className="hidden"
            />
          </div>
          <div>
            <h2 className="type-title text-[22px] font-medium text-ink">
              {profile.full_name}
            </h2>
            <p className="text-[13px] text-secondary">
              {profile.job_title ?? "Agency member"} · {profile.organizationName}
            </p>
            <p className="mt-0.5 font-mono text-[12px] text-muted">
              {profile.email}
              {profile.created_at ? ` · Joined ${format(new Date(profile.created_at), "dd MMM yyyy")}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {selectedFile ? (
                <>
                  <ParticleButton
                    type="button"
                    size="sm"
                    disabled={uploadingPhoto}
                    onClick={handleUploadPhoto}
                    pendingLabel="Uploading..."
                    successLabel="Uploaded"
                  >
                    Save photo
                  </ParticleButton>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedFile(null);
                      setPreviewUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={13} /> {avatarUrl ? "Change photo" : "Upload photo"}
                  </Button>
                  {avatarUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={removingPhoto}
                      onClick={handleRemovePhoto}
                    >
                      <Trash2 size={13} /> {removingPhoto ? "Removing..." : "Remove"}
                    </Button>
                  )}
                </>
              )}
              <span className="text-[11px] text-muted">JPG, PNG, WEBP · max 5 MB</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill value={profile.availability_status} />
          <StatusPill value={profile.role} />
        </div>
      </Card>

      {/* Personal Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned tasks"
          value={stats.assignedTasks}
          detail={`${stats.completedTasks} completed`}
          accent
        />
        <StatCard
          label="Monthly attendance"
          value={`${stats.monthlyAttendanceDays}d`}
          detail="Shifts logged this month"
        />
        <StatCard
          label="Monthly work logs"
          value={formatMinutes(stats.monthlyWorkMinutes)}
          detail="Tracked project hours"
        />
        <StatCard
          label="Weekly capacity"
          value={`${profile.weekly_capacity_hours}h`}
          detail={profile.availability_status.replaceAll("_", " ")}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
        {/* Personal Information Form */}
        <Card className="p-6">
          <div className="flex items-center gap-2 text-[15px] font-medium text-ink">
            <User size={16} className="text-brand" /> Personal information
          </div>
          <form action={handleSaveProfile} className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <FieldLabel>Full name *</FieldLabel>
              <Input name="full_name" required defaultValue={profile.full_name} />
            </div>
            <div>
              <FieldLabel>Job title</FieldLabel>
              <Input
                name="job_title"
                defaultValue={profile.job_title ?? ""}
                placeholder="e.g. Senior Creative Director"
              />
            </div>
            <div>
              <FieldLabel>Department</FieldLabel>
              <Select name="department_id" defaultValue={profile.department_id ?? ""}>
                <option value="">No department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Availability status</FieldLabel>
              <Select name="availability_status" defaultValue={profile.availability_status}>
                <option value="available">Available</option>
                <option value="busy">Busy</option>
                <option value="in_meeting">In meeting</option>
                <option value="on_leave">On leave</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Weekly capacity (hours)</FieldLabel>
              <Input
                name="weekly_capacity_hours"
                type="number"
                min={1}
                max={80}
                defaultValue={profile.weekly_capacity_hours}
              />
            </div>
            <div>
              <FieldLabel>Hourly rate (LKR)</FieldLabel>
              <Input
                name="hourly_rate"
                type="number"
                step="0.01"
                defaultValue={profile.hourly_rate ?? ""}
                placeholder="Optional"
              />
            </div>
            <div className="md:col-span-2">
              <FieldLabel>Bio / About</FieldLabel>
              <Textarea
                name="bio"
                rows={3}
                defaultValue={profile.bio ?? ""}
                placeholder="Share a brief overview of your role, focus areas, and how teammates can work with you..."
              />
            </div>
            <div className="md:col-span-2">
              <FieldLabel>Skills (comma-separated)</FieldLabel>
              <Input
                name="skills"
                defaultValue={profile.skills.join(", ")}
                placeholder="Brand Strategy, Motion Design, Paid Social"
              />
            </div>
            <div className="flex justify-end md:col-span-2">
              <ParticleButton
                type="submit"
                size="sm"
                disabled={savingProfile}
                pendingLabel="Saving..."
                successLabel="Saved"
              >
                Save profile
              </ParticleButton>
            </div>
          </form>
        </Card>

        {/* Preferences & Password */}
        <div className="space-y-6">
          <Card className="p-6">
            <div className="text-[15px] font-medium text-ink">Appearance</div>
            <p className="mt-1 text-[13px] text-secondary">
              Choose your preferred workspace surface.
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={theme === "light" ? "primary" : "outline"}
                onClick={() => setTheme("light")}
              >
                <Sun size={14} /> Light
              </Button>
              <Button
                type="button"
                size="sm"
                variant={theme === "dark" ? "primary" : "outline"}
                onClick={() => setTheme("dark")}
              >
                <Moon size={14} /> Dark
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2 text-[15px] font-medium text-ink">
              <KeyRound size={16} className="text-brand" /> Change password
            </div>
            <form onSubmit={handlePasswordChange} className="mt-4 space-y-3">
              <div>
                <FieldLabel>New password</FieldLabel>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </div>
              <div>
                <FieldLabel>Confirm password</FieldLabel>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                />
              </div>
              <ParticleButton
                type="submit"
                size="sm"
                disabled={savingPassword}
                pendingLabel="Updating..."
                successLabel="Updated"
                className="w-full"
              >
                Update password
              </ParticleButton>
            </form>
          </Card>
        </div>
      </div>

      {/* Recent Activity History */}
      <Card className="overflow-hidden">
        <div className="border-b border-line px-6 py-4 text-[15px] font-medium text-ink">
          Recent activity
        </div>
        <div className="divide-y divide-line">
          {recentActivity.length === 0 ? (
            <div className="px-6 py-8 text-[13px] text-muted">
              No recent account activity recorded yet.
            </div>
          ) : (
            recentActivity.map((act) => (
              <div key={act.id} className="flex items-center justify-between gap-3 px-6 py-3.5 text-[13px]">
                <span className="text-secondary">
                  {act.summary ?? act.action.replaceAll("_", " ")}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-muted">
                  {format(new Date(act.created_at), "dd MMM yyyy, HH:mm")}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
