"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { ConversationSummary } from "./AssistantWorkspace";
import type { SuggestedPrompt } from "../services/assistant-context.server";

const AssistantWorkspace = dynamic(
  () => import("./AssistantWorkspace").then((mod) => mod.AssistantWorkspace),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="studio-card flex h-[calc(100dvh-11.5rem)] min-h-[560px] items-center justify-center gap-2.5 rounded-[16px] border border-line bg-surface text-[13px] text-muted"
      >
        <Loader2 size={16} className="animate-spin text-brand" />
        <span>Loading TRUVO AI Assistant...</span>
      </div>
    ),
  }
);

export function AssistantWorkspaceLoader(props: {
  initialConversations: ConversationSummary[];
  suggestedPrompts: SuggestedPrompt[];
  userName: string;
  userRole: string;
  geminiConfigured: boolean;
  modelLabel: string;
}) {
  return <AssistantWorkspace {...props} />;
}
