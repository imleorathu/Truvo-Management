"use client";

import { Avatar } from "@originkit/avatars/react";

export function UserAvatar() {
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
      size={48}
    />
  );
}

export { UserAvatar as BiscuitAvatar };
