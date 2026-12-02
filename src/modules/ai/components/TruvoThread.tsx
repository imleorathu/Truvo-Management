"use client";

import {
  ActionBarPrimitive,
  AuiIf,
  ComposerPrimitive,
  ErrorPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
} from "@assistant-ui/react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Loader2,
  Pencil,
  RefreshCw,
  Square,
  User,
} from "lucide-react";
import { EdithAvatar } from "./EdithAvatar";
import { MarkdownText } from "./MarkdownText";
import type { SuggestedPrompt } from "../services/assistant-context.server";

function MessageTimestamp() {
  const createdAt = useAuiState((s) => s.message.createdAt);
  if (!createdAt) return null;
  const date = createdAt instanceof Date ? createdAt : new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  const label = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return <span className="text-[11px] text-muted tabular-nums">{label}</span>;
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="group mx-auto flex w-full max-w-3xl items-start gap-3 py-3">
      <EdithAvatar className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[12.5px] font-semibold tracking-tight text-ink">
            EDITH
          </span>
          <MessageTimestamp />
        </div>
        <div className="rounded-[14px] border border-line bg-surface px-4 py-3 shadow-sm">
          <MessagePrimitive.Parts
            components={{
              Text: MarkdownText,
            }}
          />
          <MessagePrimitive.Error>
            <ErrorPrimitive.Root className="mt-2 rounded-[8px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-600 dark:text-red-400">
              <ErrorPrimitive.Message />
            </ErrorPrimitive.Root>
          </MessagePrimitive.Error>
        </div>

        <ActionBarPrimitive.Root
          hideWhenRunning
          autohide="not-last"
          className="flex items-center gap-1 text-muted"
        >
          <ActionBarPrimitive.Copy asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] text-muted hover:bg-surface-muted hover:text-ink transition-colors"
              aria-label="Copy response"
            >
              <AuiIf condition={(s) => s.message.isCopied}>
                <Check size={12} className="text-brand" />
                <span>Copied</span>
              </AuiIf>
              <AuiIf condition={(s) => !s.message.isCopied}>
                <Copy size={12} />
                <span>Copy</span>
              </AuiIf>
            </button>
          </ActionBarPrimitive.Copy>

          <ActionBarPrimitive.Reload asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] text-muted hover:bg-surface-muted hover:text-ink transition-colors"
              aria-label="Regenerate response"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          </ActionBarPrimitive.Reload>
        </ActionBarPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="group mx-auto flex w-full max-w-3xl flex-row-reverse items-start gap-3 py-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#080808] text-[#F4F4F2] dark:bg-[#F4F4F2] dark:text-[#080808]">
        <User size={16} strokeWidth={1.6} />
      </div>
      <div className="flex max-w-[82%] flex-col items-end gap-1.5">
        <div className="rounded-[14px] bg-[#080808] px-4 py-2.5 text-[13.5px] leading-6 text-[#F4F4F2] dark:bg-[#F4F4F2] dark:text-[#080808] break-words whitespace-pre-wrap">
          <MessagePrimitive.Parts />
        </div>
        <ActionBarPrimitive.Root
          hideWhenRunning
          autohide="always"
          className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
        >
          <ActionBarPrimitive.Edit asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11.5px] text-muted hover:bg-surface-muted hover:text-ink transition-colors"
              aria-label="Edit message"
            >
              <Pencil size={12} />
              <span>Edit</span>
            </button>
          </ActionBarPrimitive.Edit>
        </ActionBarPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

function EditComposer() {
  return (
    <div className="mx-auto w-full max-w-3xl py-2">
      <ComposerPrimitive.Root className="rounded-[12px] border border-brand/50 bg-surface p-3 shadow-sm">
        <ComposerPrimitive.Input
          className="w-full resize-none bg-transparent text-[13.5px] leading-6 text-ink outline-none"
          rows={3}
        />
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <ComposerPrimitive.Cancel asChild>
            <button
              type="button"
              className="rounded-[8px] border border-line px-3 py-1.5 text-[12px] text-secondary hover:text-ink"
            >
              Cancel
            </button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <button
              type="button"
              className="rounded-[8px] bg-brand px-3 py-1.5 text-[12px] font-medium text-[#080808] hover:bg-brand-hover"
            >
              Save &amp; Resend
            </button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </div>
  );
}

export function TruvoThread({
  suggestedPrompts,
  chatError,
  onRetry,
}: {
  suggestedPrompts: SuggestedPrompt[];
  chatError: string | null;
  onRetry: () => void;
}) {
  return (
    <ThreadPrimitive.Root className="relative flex min-h-0 flex-1 flex-col bg-canvas/40">
      <ThreadPrimitive.Viewport className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <ThreadPrimitive.Empty>
          <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center sm:py-12">
            <EdithAvatar />
            <h2 className="mt-4 text-[22px] font-semibold tracking-tight text-ink sm:text-[24px]">
              EDITH
            </h2>
            <p className="mt-1 text-[13px] font-medium text-secondary">
              Your intelligent TRUVO assistant.
            </p>
            <p className="mt-2 max-w-md text-[14px] text-ink">
              &ldquo;Hello! I&apos;m EDITH. How can I help you today?&rdquo;
            </p>

            <div className="mt-7 grid w-full gap-2.5 text-left sm:grid-cols-2">
              {suggestedPrompts.map((item) => (
                <ThreadPrimitive.Suggestion
                  key={item.title}
                  prompt={item.prompt}
                  send
                  asChild
                >
                  <button
                    type="button"
                    className="apple-press group flex items-start justify-between gap-2 rounded-[12px] border border-line bg-surface p-3.5 text-left transition-colors hover:border-brand/40 hover:bg-surface-muted/40"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-ink">
                        {item.title}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[12px] text-muted">
                        {item.prompt}
                      </div>
                    </div>
                    <ArrowUpRight
                      size={14}
                      className="mt-0.5 shrink-0 text-muted group-hover:text-brand transition-colors"
                    />
                  </button>
                </ThreadPrimitive.Suggestion>
              ))}
            </div>
          </div>
        </ThreadPrimitive.Empty>

        <ThreadPrimitive.Messages
          components={{
            UserMessage,
            EditComposer,
            AssistantMessage,
          }}
        />

        <AuiIf condition={(s) => s.thread.isRunning}>
          <div className="mx-auto flex w-full max-w-3xl items-center gap-3 py-3 text-[12.5px] text-muted">
            <EdithAvatar />
            <div className="flex items-center gap-2">
              <span className="font-medium text-ink">EDITH</span>
              <Loader2 size={13} className="animate-spin text-brand" />
              <span>is generating a response...</span>
            </div>
          </div>
        </AuiIf>

        {chatError && (
          <div
            role="alert"
            className="mx-auto my-3 flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-[12px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13px] text-red-600 dark:text-red-400"
          >
            <div className="flex items-center gap-3 min-w-0">
              <EdithAvatar />
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-ink">EDITH</div>
                <div>{chatError}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-red-500/40 bg-surface px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-surface-muted"
            >
              <RefreshCw size={12} />
              Retry
            </button>
          </div>
        )}
      </ThreadPrimitive.Viewport>

      <ThreadPrimitive.ScrollToBottom asChild>
        <button
          type="button"
          aria-label="Scroll to latest message"
          className="absolute bottom-24 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line bg-surface p-2 text-secondary shadow-md hover:text-ink disabled:hidden"
        >
          <ArrowDown size={15} />
        </button>
      </ThreadPrimitive.ScrollToBottom>

      <div className="border-t border-line bg-surface px-4 py-3 sm:px-6">
        <ComposerPrimitive.Root className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-[14px] border border-line bg-canvas/50 p-2 focus-within:border-brand/50 transition-colors">
          <ComposerPrimitive.Input
            rows={1}
            autoFocus
            placeholder="Message EDITH about projects, tasks, workload, or plans..."
            aria-label="Message EDITH"
            className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[13.5px] leading-5 text-ink outline-none placeholder:text-muted"
          />

          <AuiIf condition={(s) => !s.thread.isRunning}>
            <ComposerPrimitive.Send asChild>
              <button
                type="submit"
                aria-label="Send message"
                className="apple-press flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand text-[#080808] hover:bg-brand-hover disabled:opacity-40"
              >
                <ArrowUp size={16} strokeWidth={2} />
              </button>
            </ComposerPrimitive.Send>
          </AuiIf>

          <AuiIf condition={(s) => s.thread.isRunning}>
            <ComposerPrimitive.Cancel asChild>
              <button
                type="button"
                aria-label="Stop generation"
                title="Stop generation"
                className="apple-press flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface-muted px-3 text-[12px] font-medium text-ink hover:border-brand/50"
              >
                <Square size={12} className="fill-current" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            </ComposerPrimitive.Cancel>
          </AuiIf>
        </ComposerPrimitive.Root>
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-muted">
          EDITH · Scoped to your TRUVO role permissions · Read-only workspace context · Never mutates records without confirmation
        </p>
      </div>
    </ThreadPrimitive.Root>
  );
}
