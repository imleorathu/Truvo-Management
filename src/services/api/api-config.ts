export const API_CONFIG = {
  baseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api").replace(/\/+$/, ""),
  apiPrefix: "/v1",
  csrfCookieName: "truvo_csrf",
} as const;

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_CONFIG.baseUrl}${API_CONFIG.apiPrefix}${normalized}`;
}
