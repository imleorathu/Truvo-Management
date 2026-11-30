"use client";

import { useEffect, useState } from "react";
import type { WorkLogEntry } from "../types/work-log.types";

export function useTimeTracker(entries: WorkLogEntry[]) {
  const running = entries.find((e) => e.is_running) ?? null;
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!running?.started_at) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      setElapsedSec(
        Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(running.started_at!).getTime()) / 1000
          )
        )
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [running?.started_at]);

  const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  return {
    running,
    formattedClock: `${hh}:${mm}:${ss}`,
  };
}
