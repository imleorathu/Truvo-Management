import type { Transition } from "motion/react";

export const UNSLOP_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const APPLE_SPRING_DEFAULT: Transition = {
  duration: 0.26,
  ease: UNSLOP_EASE,
};

export const APPLE_SPRING_SNAPPY: Transition = {
  duration: 0.18,
  ease: UNSLOP_EASE,
};

export const APPLE_SPRING_SHEET: Transition = {
  duration: 0.32,
  ease: UNSLOP_EASE,
};

export function projectMomentum(initialVelocityPxPerSec: number, decelerationRate = 0.996): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

export function rubberband(overshoot: number, dimension: number, constant = 0.5): number {
  if (dimension <= 0) return 0;
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
