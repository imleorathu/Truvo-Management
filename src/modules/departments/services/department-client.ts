export async function departmentRequest<T>(
  path = "",
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  const csrf =
    typeof document === "undefined"
      ? ""
      : document.cookie
          .split("; ")
          .find((v) => v.startsWith("truvo_csrf="))
          ?.slice("truvo_csrf=".length);
  if (csrf && init?.method && init.method !== "GET")
    headers.set("X-CSRF-Token", decodeURIComponent(csrf));
  const response = await fetch(`/api/v1/departments${path}`, {
    ...init,
    cache: "no-store",
    headers,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      typeof body.error === "string"
        ? body.error
        : (body.error?.message ??
          "Unable to complete department operation. Please retry."),
    );
  return body as T;
}
