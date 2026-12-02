"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat, type UIMessage } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useAISDKRuntime } from "@assistant-ui/react-ai-sdk";
import {
  Bot,
  Check,
  Loader2,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateInTz } from "@/utils";
import { TruvoThread } from "./TruvoThread";
import type { SuggestedPrompt } from "../services/assistant-context.server";

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

type StoredMessageRow = {
  id?: string;
  role?: string;
  content?: string;
  parts?: Array<{ type?: string; text?: string }>;
};

function storedToUIMessages(raw: unknown): UIMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: UIMessage[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as StoredMessageRow | null;
    if (!item || typeof item !== "object") continue;
    const role = item.role === "assistant" ? "assistant" : "user";
    const id = typeof item.id === "string" && item.id ? item.id : `hist-${i}`;
    let text = "";
    if (typeof item.content === "string") {
      text = item.content;
    } else if (Array.isArray(item.parts)) {
      text = item.parts
        .filter((p) => p?.type === "text" && typeof p.text === "string")
        .map((p) => p.text)
        .join("");
    }
    if (text.trim()) {
      out.push({
        id,
        role,
        parts: [{ type: "text", text }],
      });
    }
  }
  return out;
}

function formatErrorMessage(err: Error | undefined): string | null {
  if (!err) return null;
  const raw = err.message || "";
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // Plain text message
  }
  if (raw.toLowerCase().includes("failed to fetch") || raw.toLowerCase().includes("network")) {
    return "Network connection failed. Please check your connection and try again.";
  }
  return raw || "Gemini service temporarily unavailable. Please try again.";
}

export function AssistantWorkspace({
  initialConversations,
  suggestedPrompts,
  userName,
  userRole,
  geminiConfigured,
  modelLabel,
}: {
  initialConversations: ConversationSummary[];
  suggestedPrompts: SuggestedPrompt[];
  userName: string;
  userRole: string;
  geminiConfigured: boolean;
  modelLabel: string;
}) {
  const [conversations, setConversations] =
    useState<ConversationSummary[]>(initialConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const activeConvRef = useRef<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    activeConvRef.current = activeConversationId;
  }, [activeConversationId]);

  const refreshConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/conversations?limit=50", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const body = (await res.json()) as { conversations?: ConversationSummary[] };
      if (Array.isArray(body.conversations)) {
        setConversations(body.conversations);
      }
    } catch {
      // Non-blocking sidebar refresh
    }
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ai",
        body: () => ({
          conversationId: activeConvRef.current ?? undefined,
        }),
        fetch: async (input, init) => {
          const response = await fetch(input, init);
          const headerConvId = response.headers.get("X-Conversation-Id");
          if (headerConvId && headerConvId !== activeConvRef.current) {
            activeConvRef.current = headerConvId;
            setActiveConversationId(headerConvId);
          }
          return response;
        },
      }),
    []
  );

  const chat = useChat({
    transport,
    onFinish: () => {
      void refreshConversations();
    },
  });

  const runtime = useAISDKRuntime(chat);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  async function handleSelectConversation(conv: ConversationSummary) {
    if (conv.id === activeConversationId && !loadingConversation) {
      setMobileSidebarOpen(false);
      return;
    }
    if (chat.status === "streaming" || chat.status === "submitted") {
      await chat.stop();
    }
    setLoadingConversation(true);
    setMobileSidebarOpen(false);
    try {
      const res = await fetch(`/api/ai/conversations/${conv.id}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        toast.error("Unable to load conversation.");
        return;
      }
      const body = (await res.json()) as {
        conversation?: { id: string; title: string; messages: unknown };
      };
      activeConvRef.current = conv.id;
      setActiveConversationId(conv.id);
      chat.setMessages(storedToUIMessages(body.conversation?.messages));
    } catch {
      toast.error("Unable to load conversation.");
    } finally {
      setLoadingConversation(false);
    }
  }

  async function handleNewChat() {
    if (chat.status === "streaming" || chat.status === "submitted") {
      await chat.stop();
    }
    activeConvRef.current = null;
    setActiveConversationId(null);
    chat.setMessages([]);
    setMobileSidebarOpen(false);
  }

  async function handleRenameSubmit(convId: string) {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      const res = await fetch(`/api/ai/conversations/${convId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) {
        toast.error("Unable to rename conversation.");
        return;
      }
      const body = (await res.json()) as { conversation?: ConversationSummary };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, title: body.conversation?.title ?? trimmed }
            : c
        )
      );
      toast.success("Conversation renamed.");
    } catch {
      toast.error("Unable to rename conversation.");
    } finally {
      setRenamingId(null);
    }
  }

  async function handleDeleteConversation(convId: string) {
    if (deletingId) return;
    setDeletingId(convId);
    try {
      const res = await fetch(`/api/ai/conversations/${convId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Unable to delete conversation.");
        return;
      }
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        activeConvRef.current = null;
        setActiveConversationId(null);
        chat.setMessages([]);
      }
      toast.success("Conversation deleted.");
    } catch {
      toast.error("Unable to delete conversation.");
    } finally {
      setDeletingId(null);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-line p-3.5">
        <button
          type="button"
          onClick={() => void handleNewChat()}
          className="apple-press flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-brand px-3 py-2 text-[13px] font-medium text-[#080808] hover:bg-brand-hover"
        >
          <Plus size={15} strokeWidth={2} />
          <span>New Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close conversation sidebar"
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-line text-secondary hover:text-ink lg:hidden"
        >
          <X size={16} />
        </button>
      </div>

      <div className="border-b border-line p-3">
        <div className="relative">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            className="h-8 w-full rounded-[8px] border border-line bg-canvas/60 pl-8 pr-2.5 text-[12.5px] text-ink outline-none placeholder:text-muted focus:border-brand/50"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredConversations.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12px] text-muted">
            {conversations.length === 0
              ? "No saved conversations yet. Start a new chat to save history."
              : "No matching conversations."}
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isRenaming = renamingId === conv.id;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[12.5px] transition-colors ${
                  isActive
                    ? "bg-brand/10 text-ink border border-brand/25"
                    : "text-secondary hover:bg-surface-muted/70 hover:text-ink border border-transparent"
                }`}
              >
                {isRenaming ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRenameSubmit(conv.id);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1"
                  >
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      aria-label="Rename conversation"
                      maxLength={120}
                      className="h-7 min-w-0 flex-1 rounded-[6px] border border-brand/50 bg-surface px-2 text-[12px] text-ink outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save title"
                      className="rounded-[6px] p-1 text-brand hover:bg-surface"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingId(null)}
                      aria-label="Cancel rename"
                      className="rounded-[6px] p-1 text-muted hover:text-ink"
                    >
                      <X size={13} />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSelectConversation(conv)}
                      className="flex min-w-0 flex-1 items-start gap-2 text-left"
                    >
                      <MessageSquare
                        size={14}
                        className={`mt-0.5 shrink-0 ${
                          isActive ? "text-brand" : "text-muted"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-ink">
                          {conv.title}
                        </div>
                        <div className="text-[10.5px] text-muted">
                          {formatDateInTz(conv.updated_at)}
                        </div>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        aria-label={`Rename ${conv.title}`}
                        title="Rename"
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameValue(conv.title);
                        }}
                        className="rounded-[6px] p-1 text-muted hover:bg-surface hover:text-ink"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${conv.title}`}
                        title="Delete"
                        disabled={deletingId === conv.id}
                        onClick={() => void handleDeleteConversation(conv.id)}
                        className="rounded-[6px] p-1 text-muted hover:bg-surface hover:text-red-600 disabled:opacity-40"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="studio-card relative flex h-[calc(100dvh-11.5rem)] min-h-[560px] overflow-hidden rounded-[16px] border border-line bg-surface">
      {/* Desktop Conversation Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-line lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Conversation Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-line shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open conversations"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-line text-secondary hover:text-ink lg:hidden"
            >
              <Menu size={16} />
            </button>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-brand/25 bg-brand/10 text-brand">
              <Bot size={16} strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[14px] font-medium text-ink">
                {activeConversation?.title ?? "New Conversation"}
              </div>
              <div className="flex items-center gap-2 text-[11.5px] text-muted">
                <span className="capitalize">{userRole.replaceAll("_", " ")} scope</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Sparkles size={11} className="text-brand" />
                  {geminiConfigured ? modelLabel : "Live Workspace Snapshot"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleNewChat()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-line bg-surface-muted/60 px-2.5 py-1.5 text-[12px] font-medium text-ink hover:border-brand/40"
          >
            <Plus size={13} />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        </header>

        {loadingConversation ? (
          <div
            role="status"
            className="flex flex-1 items-center justify-center gap-2 text-[13px] text-muted"
          >
            <Loader2 size={16} className="animate-spin text-brand" />
            <span>Loading conversation...</span>
          </div>
        ) : (
          <AssistantRuntimeProvider runtime={runtime}>
            <TruvoThread
              userName={userName}
              suggestedPrompts={suggestedPrompts}
              chatError={formatErrorMessage(chat.error)}
              onRetry={() => void chat.regenerate()}
            />
          </AssistantRuntimeProvider>
        )}
      </div>
    </div>
  );
}
