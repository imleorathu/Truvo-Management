import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

export const buttonVariants = cva(
  "apple-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/25 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-[#080808] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover",
        default:
          "bg-brand text-[#080808] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover",
        secondary:
          "bg-[#080808] text-[#F4F4F2] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-neutral-800 dark:bg-[#F4F4F2] dark:text-[#080808] dark:hover:bg-neutral-200",
        outline:
          "border border-line bg-surface text-ink hover:bg-surface-muted",
        ghost: "text-secondary hover:bg-surface-muted hover:text-ink",
        danger:
          "border border-brand/30 bg-brand/8 text-brand-ink hover:bg-brand hover:text-[#080808] dark:text-brand",
        destructive:
          "bg-red-600 text-white shadow-sm hover:bg-red-700",
        link: "text-brand underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-9 px-4 text-[14px]",
        default: "h-9 px-4 text-[14px]",
        lg: "h-11 px-5 text-[14px]",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows an inline spinner, disables clicks, and sets aria-busy. */
  loading?: boolean;
  /** Optional text shown while loading (defaults to children). */
  loadingText?: React.ReactNode;
}

function InlineSpinner() {
  return (
    <svg
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0 animate-spin [animation-duration:700ms]"
      fill="none"
      viewBox="0 0 16 16"
    >
      <circle
        cx="8"
        cy="8"
        opacity="0.25"
        r="6"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M14 8a6 6 0 0 0-6-6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      loadingText,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <InlineSpinner />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          children
        )}
      </button>
    );
  }
);
Button.displayName = "Button";
