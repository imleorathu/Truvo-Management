"use client";

import { useState } from "react";
import { Bot, Send, User, Loader2, ArrowUpRight } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };

const PROMPTS = [
  "Summarize active projects and overdue risks",
  "Draft a weekly client status update",
  "Outline tasks for a 4-week brand launch",
  "List pending creative approvals by priority",
];

export function AiChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Connected to your TRUVO workspace projects, tasks, clients, and approvals (scoped to your role). Ask for a summary, risk review, task plan, or client update.",
    },
  ]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendPrompt(text: string) {
    if (!text.trim() || busy) return;
    const next: Message[] = [...messages, { role: "user", content: text.trim() }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, conversationId }),
      });
      const data = (await r.json()) as {
        reply?: string;
        error?: string;
        conversationId?: string;
      };
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages([
        ...next,
        { role: "assistant", content: data.reply ?? data.error ?? "No response received" },
      ]);
    } catch {
      setMessages([
        ...next,
        { role: "assistant", content: "Could not reach the assistant endpoint. Check server configuration." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="studio-card flex min-h-[560px] flex-col rounded-[14px]">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="flex items-center gap-3">
          <Bot size={18} strokeWidth={1.5} className="text-secondary" />
          <div>
            <div className="text-[14px] font-medium text-ink">TRUVO Assistant</div>
            <div className="text-[12px] text-muted">
              Read-only access to your workspace records · Server-side OpenAI Responses API
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-line bg-surface-muted/40 px-6 py-3">
        {PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={busy}
            onClick={() => sendPrompt(p)}
            className="apple-press inline-flex items-center gap-1.5 rounded-[6px] border border-line bg-surface px-2.5 py-1.5 text-[12px] text-secondary hover:text-ink"
          >
            <span>{p}</span>
            <ArrowUpRight size={13} strokeWidth={1.5} className="text-muted" />
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-6">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-line ${
                m.role === "assistant"
                  ? "bg-surface-muted text-ink"
                  : "bg-[#080808] text-[#F4F4F2] dark:bg-[#F4F4F2] dark:text-[#080808]"
              }`}
            >
              {m.role === "assistant" ? (
                <Bot size={15} strokeWidth={1.5} />
              ) : (
                <User size={15} strokeWidth={1.5} />
              )}
            </div>
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-[12px] px-4 py-3 text-[13px] leading-6 ${
                m.role === "assistant"
                  ? "border border-line bg-surface-muted/60 text-ink"
                  : "bg-[#080808] text-[#F4F4F2] dark:bg-[#F4F4F2] dark:text-[#080808]"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <Loader2 size={14} strokeWidth={1.5} className="animate-spin" /> Reading workspace data
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex gap-2 border-t border-line p-4"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about projects, deadlines, clients, or approvals"
          className="h-10 min-w-0 flex-1 rounded-[8px] border border-line bg-surface px-3.5 text-[14px] text-ink outline-none placeholder:text-muted focus:border-ink/40"
        />
        <button
          disabled={busy || !input.trim()}
          className="apple-press flex h-10 items-center justify-center rounded-[8px] bg-brand px-4 font-medium text-[#080808] hover:bg-brand-hover disabled:opacity-45"
          aria-label="Send message"
        >
          <Send size={16} strokeWidth={1.5} />
        </button>
      </form>
    </div>
  );
}
