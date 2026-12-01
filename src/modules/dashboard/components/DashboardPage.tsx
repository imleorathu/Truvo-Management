"use client";

import { RoleBasedDashboard } from "./RoleBasedDashboard";
import type { DashboardPayload } from "../types/dashboard.types";

/**
 * Thin alias preserving existing imports while delegating 100% to the unified RoleBasedDashboard engine.
 */
export function DashboardPage({ initialData }: { initialData: DashboardPayload }) {
  return <RoleBasedDashboard initialData={initialData} />;
}
