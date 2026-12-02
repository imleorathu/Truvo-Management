"use client";

import { memo, useState } from "react";
import {
  MarkdownTextPrimitive,
  type CodeHeaderProps,
} from "@assistant-ui/react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

function CodeHeader({ language, code }: CodeHeaderProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  return (
    <div className="flex items-center justify-between rounded-t-[10px] border-b border-line bg-surface-muted px-3.5 py-2 text-[11px] font-mono text-secondary">
      <span className="lowercase">{language || "code"}</span>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] text-secondary hover:bg-surface hover:text-ink transition-colors"
        aria-label="Copy code"
      >
        {copied ? (
          <>
            <Check size={12} className="text-brand" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={12} />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}

const markdownComponents = {
  h1: ({ className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h1
      className={`mt-4 mb-2 text-[17px] font-semibold tracking-tight text-ink first:mt-0 ${className}`}
      {...props}
    />
  ),
  h2: ({ className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h2
      className={`mt-4 mb-2 text-[15px] font-semibold text-ink first:mt-0 ${className}`}
      {...props}
    />
  ),
  h3: ({ className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3
      className={`mt-3 mb-1.5 text-[14px] font-semibold text-ink first:mt-0 ${className}`}
      {...props}
    />
  ),
  h4: ({ className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h4
      className={`mt-3 mb-1 text-[13px] font-semibold text-ink first:mt-0 ${className}`}
      {...props}
    />
  ),
  p: ({ className = "", ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p className={`my-2 leading-6 text-ink first:mt-0 last:mb-0 ${className}`} {...props} />
  ),
  ul: ({ className = "", ...props }: React.HTMLAttributes<HTMLUListElement>) => (
    <ul className={`my-2 ml-5 list-disc space-y-1 text-ink ${className}`} {...props} />
  ),
  ol: ({ className = "", ...props }: React.HTMLAttributes<HTMLOListElement>) => (
    <ol className={`my-2 ml-5 list-decimal space-y-1 text-ink ${className}`} {...props} />
  ),
  li: ({ className = "", ...props }: React.HTMLAttributes<HTMLLIElement>) => (
    <li className={`leading-6 ${className}`} {...props} />
  ),
  blockquote: ({ className = "", ...props }: React.HTMLAttributes<HTMLQuoteElement>) => (
    <blockquote
      className={`my-3 border-l-2 border-brand/60 bg-surface-muted/50 py-1.5 pl-3.5 pr-3 text-[13px] text-secondary rounded-r-[8px] ${className}`}
      {...props}
    />
  ),
  a: ({
    className = "",
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
    const safeHref =
      href && (href.startsWith("https://") || href.startsWith("http://") || href.startsWith("/"))
        ? href
        : "#";
    return (
      <a
        href={safeHref}
        target={safeHref.startsWith("/") ? undefined : "_blank"}
        rel={safeHref.startsWith("/") ? undefined : "noopener noreferrer"}
        className={`font-medium text-brand underline underline-offset-2 hover:opacity-80 ${className}`}
        {...props}
      />
    );
  },
  table: ({ className = "", ...props }: React.TableHTMLAttributes<HTMLTableElement>) => (
    <div className="my-3 w-full overflow-x-auto rounded-[10px] border border-line">
      <table className={`w-full border-collapse text-left text-[12.5px] ${className}`} {...props} />
    </div>
  ),
  thead: ({ className = "", ...props }: React.HTMLAttributes<HTMLTableSectionElement>) => (
    <thead className={`bg-surface-muted/70 text-secondary ${className}`} {...props} />
  ),
  th: ({ className = "", ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
    <th
      className={`border-b border-line px-3 py-2 font-medium text-ink whitespace-nowrap ${className}`}
      {...props}
    />
  ),
  td: ({ className = "", ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
    <td className={`border-b border-line/60 px-3 py-2 text-ink align-top ${className}`} {...props} />
  ),
  pre: ({ className = "", ...props }: React.HTMLAttributes<HTMLPreElement>) => (
    <pre
      className={`my-3 overflow-x-auto rounded-b-[10px] border border-t-0 border-line bg-[#101010] p-3.5 text-[12.5px] leading-5 text-[#F4F4F2] font-mono ${className}`}
      {...props}
    />
  ),
  code: ({ className = "", ...props }: React.HTMLAttributes<HTMLElement>) => {
    const isBlock = className.includes("language-");
    if (isBlock) {
      return <code className={`font-mono ${className}`} {...props} />;
    }
    return (
      <code
        className={`rounded-[5px] border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[12px] text-ink ${className}`}
        {...props}
      />
    );
  },
  hr: () => <hr className="my-4 border-line" />,
  CodeHeader,
};

function MarkdownTextImpl() {
  return (
    <MarkdownTextPrimitive
      remarkPlugins={[remarkGfm]}
      className="truvo-markdown break-words text-[13.5px] leading-6 text-ink"
      components={markdownComponents}
    />
  );
}

export const MarkdownText = memo(MarkdownTextImpl);
