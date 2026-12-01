"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { APPLE_SPRING_SHEET, projectMomentum, rubberband } from "@/lib/motion";
import { cn } from "@/components/ui";

/**
 * Apple Fluid Slide-Over Sheet:
 * - Symmetric enter & exit along the same spatial edge (right↔right or left↔left)
 * - 1:1 Pointer Events drag tracking with velocity handoff & momentum projection
 * - Soft rubber-banding when dragged past the resting edge
 * - Interruptible mid-flight and Escape-key dismissible
 */
export function SlideOverSheet({
  open,
  onClose,
  side = "right",
  widthClass = "max-w-xl",
  children,
}: {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  widthClass?: string;
  children: React.ReactNode;
}) {
  const x = useMotionValue(0);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    samples: { x: number; t: number }[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    x.set(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, x]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Only drag from the drag handle or non-interactive header region
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea")) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragRef.current;
    if (!st?.active) return;
    const rawDelta = e.clientX - st.startX;
    const width = sheetRef.current?.offsetWidth ?? 420;
    const isDismissDir = side === "right" ? rawDelta > 0 : rawDelta < 0;
    const nextX = isDismissDir
      ? rawDelta
      : rubberband(rawDelta, width * 0.45, 0.35);
    x.set(nextX);
    const now = performance.now();
    st.samples.push({ x: e.clientX, t: now });
    if (st.samples.length > 6) st.samples.shift();
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragRef.current;
    if (!st?.active) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }

    const first = st.samples[0];
    const last = st.samples[st.samples.length - 1];
    const dt = Math.max(1, (last?.t ?? 0) - (first?.t ?? 0));
    const velocityPxPerSec = (((last?.x ?? 0) - (first?.x ?? 0)) / dt) * 1000;
    const width = sheetRef.current?.offsetWidth ?? 420;
    const current = x.get();
    const projected = current + projectMomentum(velocityPxPerSec, 0.992);

    const shouldDismiss =
      side === "right"
        ? projected > width * 0.35 && velocityPxPerSec >= -150
        : projected < -width * 0.35 && velocityPxPerSec <= 150;

    if (shouldDismiss) {
      onClose();
    } else {
      animate(x, 0, {
        ...APPLE_SPRING_SHEET,
        velocity: velocityPxPerSec,
      });
    }
  }

  const offscreen = side === "right" ? "100%" : "-100%";

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex",
            side === "right" ? "justify-end" : "justify-start"
          )}
        >
          {/* Dimming scrim with subtle material blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={onClose}
            className="fixed inset-0 bg-[#080808]/55 backdrop-blur-[6px]"
          />

          <motion.div
            ref={sheetRef}
            style={{ x }}
            initial={{ x: offscreen }}
            animate={{ x: 0 }}
            exit={{ x: offscreen }}
            transition={APPLE_SPRING_SHEET}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={cn(
              "relative z-10 h-full w-full overflow-hidden bg-surface text-ink shadow-[0_24px_80px_rgba(8,8,8,0.35)]",
              side === "right" ? "border-l border-line" : "border-r border-white/10",
              widthClass
            )}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
