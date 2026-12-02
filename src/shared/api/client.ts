export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
  get uncertain() {
    return this.status === 0 || this.status >= 500;
  }
}

function csrfCookie(): string | undefined {
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("XSRF-TOKEN="));
  return value
    ? decodeURIComponent(value.slice("XSRF-TOKEN=".length))
    : undefined;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; key?: string } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") {
    let csrf = csrfCookie();
    if (!csrf) {
      const result = await api<{ token: string }>("/api/auth/csrf");
      csrf = csrfCookie() ?? result.token;
    }
    headers["X-XSRF-TOKEN"] = csrf;
    headers["Content-Type"] = "application/json";
  }
  if (options.key) headers["Idempotency-Key"] = options.key;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      credentials: "same-origin",
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK",
      "Connection lost. The outcome may be unknown. Retry the saved request; do not collect payment again.",
    );
  }
  if (!response.ok) {
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (
      response.status === 401 &&
      path !== "/api/auth/me" &&
      path !== "/api/auth/login"
    )
      window.dispatchEvent(new Event("pos:session-expired"));
    const fields: Record<string, string> = {};
    if (record(data) && record(data.fields))
      for (const [k, v] of Object.entries(data.fields))
        if (typeof v === "string") fields[k] = v;
    throw new ApiError(
      response.status,
      record(data) && typeof data.code === "string"
        ? data.code
        : "REQUEST_FAILED",
      record(data) && typeof data.message === "string"
        ? data.message
        : `Request failed (${response.status}). Please retry.`,
      fields,
    );
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (null as T);
}
