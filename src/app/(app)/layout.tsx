import { AppShell } from "@/components/layout";
import { MotionProvider } from "@/components/motion-provider";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MotionProvider>
      <AppShell>{children}</AppShell>
    </MotionProvider>
  );
}
