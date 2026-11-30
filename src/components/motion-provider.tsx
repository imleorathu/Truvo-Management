"use client";

import { MotionConfig } from "motion/react";
import { APPLE_SPRING_DEFAULT } from "@/lib/motion";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={APPLE_SPRING_DEFAULT}>
      {children}
    </MotionConfig>
  );
}
