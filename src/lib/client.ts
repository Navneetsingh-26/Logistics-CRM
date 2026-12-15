// Small helper for calling our own API from the browser.
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string; fields: Record<string, string> };

export async function callApi<T = unknown>(method: string, url: string, body?: unknown): Promise<ApiResult<T>> {
  const isFile = body instanceof FormData;
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined && !isFile ? { "Content-Type": "application/json" } : undefined,
      body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
    });
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: json as T };
    // Login expired. Full page load on purpose: it clears every page kept in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res.status === 401 && !url.startsWith("/api/auth/")) window.location.assign("/login");
    return { ok: false, status: res.status, message: json?.error?.message ?? "Something went wrong", fields: json?.error?.fields ?? {} };
  } catch {
    return { ok: false, status: 0, message: "Cannot reach the server. Check your connection and try again.", fields: {} };
  }
}
