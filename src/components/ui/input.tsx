import type React from "react";
import { cn } from "@/utils/cn";

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-1.5 block text-[13px] font-normal text-secondary">
      {children}
    </label>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-[14px] text-ink outline-none transition-colors placeholder:text-muted focus:border-ink/40",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-[14px] text-ink outline-none transition-colors focus:border-ink/40",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-[8px] border border-line bg-surface px-3 py-2 text-[14px] leading-5 text-ink outline-none transition-colors placeholder:text-muted focus:border-ink/40",
        className
      )}
      {...props}
    />
  );
}
