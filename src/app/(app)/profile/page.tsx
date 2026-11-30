import type { Metadata } from "next";
import { getWorkspaceContext } from "@/services/supabase/workspace";
import { PageHeading } from "@/components/page-heading";
import { ProfileView, getProfilePageData } from "@/modules/profile";

export const metadata: Metadata = {
  title: "Profile · TRUVO Workspace",
};

export default async function ProfilePage() {
  const ctx = await getWorkspaceContext();
  const data = await getProfilePageData(ctx);

  return (
    <div>
      <PageHeading
        title="Profile"
        description="Personal details, availability, theme preferences, password security, and account activity."
      />
      <ProfileView data={data} />
    </div>
  );
}
