"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "./button";

export interface SubmitButtonProps extends Omit<ButtonProps, "type"> {
  /** Text displayed while the enclosing Server Action form is submitting. */
  pendingText?: React.ReactNode;
}

/**
 * Form submit button powered by React 19 `useFormStatus()`.
 * Automatically shows a real inline spinner, disables duplicate clicks,
 * and sets `aria-busy` while the parent `<form action={...}>` is pending.
 */
export function SubmitButton({
  children,
  pendingText,
  loading,
  disabled,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const isBusy = Boolean(loading || pending);

  return (
    <Button
      type="submit"
      loading={isBusy}
      loadingText={pendingText ?? children}
      disabled={disabled || isBusy}
      {...props}
    >
      {children}
    </Button>
  );
}
