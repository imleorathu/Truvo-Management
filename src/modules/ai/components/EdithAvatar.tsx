"use client";

import { memo } from "react";
import { Avatar } from "@originkit/avatars/react";

const EDITH_OVERRIDES = {
  shape: 0.3889,
  "color:tile": 16721446,
  fill: 0.2143,
} as const;

function EdithAvatarImpl({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center leading-none ${className}`}
      aria-label="EDITH avatar"
      data-edith-avatar="true"
    >
      <Avatar
        style="glyphs"
        name="EDITH"
        overrides={EDITH_OVERRIDES}
        size={48}
      />
    </span>
  );
}

export const EdithAvatar = memo(EdithAvatarImpl);
