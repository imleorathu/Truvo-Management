import type { Metadata } from "next";
import { LoginForm } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Sign in · TRUVO Workspace",
};

export default function LoginPage() {
  return <LoginForm />;
}
