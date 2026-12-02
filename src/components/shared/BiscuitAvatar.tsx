"use client";

import { Avatar } from "@originkit/avatars/react";

export function UserAvatar({ size = 48 }: { size?: number }) {
  return (
    <Avatar
      style="animals"
      name="Biscuit"
      overrides={{
        "mood": 0.7308,
        "pose": 0.75,
        "tile": 0.2778,
        "color:tile": 16711680,
      }}
      size={size}
    />
  );
}

export { UserAvatar as BiscuitAvatar };
