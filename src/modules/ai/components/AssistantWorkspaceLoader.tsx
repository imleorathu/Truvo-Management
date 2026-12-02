"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { EdithAvatar } from "./EdithAvatar";
import type { ConversationSummary } from "./AssistantWorkspace";
import type { SuggestedPrompt } from "../services/assistant-context.server";

const AssistantWorkspace = dynamic(
  () => import("./AssistantWorkspace").then((mod) => mod.AssistantWorkspace),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="studio-card flex h-[calc(100dvh-11.5rem)] min-h-[560px] flex-col items-center justify-center gap-3 rounded-[16px] border border-line bg-surface text-[13px] text-muted"
      >
        <EdithAvatar />
        <div className="flex items-center gap-2">
          <Loader2 size={15} className="animate-spin text-brand" />
          <span>Loading EDITH...</span>
        </div>
      </div>
    ),
  }
);

export function AssistantWorkspaceLoader(props: {
  initialConversations: ConversationSummary[];
  suggestedPrompts: SuggestedPrompt[];
  userRole: string;
}) {
  return <AssistantWorkspace {...props} />;
}
