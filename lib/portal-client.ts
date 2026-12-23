/** Browser helpers shared by the client portal and its admin screens. */

export type SendResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function send<T = unknown>(
  url: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<SendResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: data as T };
    return { ok: false, error: data?.error ?? "Something went wrong. Please try again." };
  } catch {
    return { ok: false, error: "No connection. Please try again." };
  }
}

/** Asks our API for a one-time URL, then sends the file straight to storage. */
export async function uploadFile(
  endpoint: string,
  file: File,
  folder?: "tasks" | "payments" | "files"
): Promise<SendResult<{ path: string; name: string }>> {
  const slot = await send<{ path: string; url: string; contentType: string }>(
    endpoint,
    "POST",
    { folder, name: file.name, size: file.size }
  );
  if (!slot.ok) return slot;
  const { path, url, contentType } = slot.data;
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: file,
  }).catch(() => null);
  return res?.ok
    ? { ok: true, data: { path, name: file.name } }
    : { ok: false, error: "The file could not be uploaded. Please try again." };
}
