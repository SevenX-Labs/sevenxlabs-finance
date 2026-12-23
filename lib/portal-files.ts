import "server-only";
import { randomUUID } from "node:crypto";
import type { Portal } from "@/lib/generated/prisma/client";
import { cleanText, MAX_FILE_BYTES, MAX_SCREENSHOT_BYTES } from "@/lib/portal";
import { getAdminSupabase } from "@/lib/supabase/server";

/**
 * Files go from the browser straight to Supabase Storage through a one-time
 * signed URL: Vercel rejects request bodies over 4.5 MB. What arrived is
 * checked when the form that refers to it is submitted.
 */
const BUCKET = "portal-attachments";
const SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

export type UploadFolder = "tasks" | "payments" | "deliverables";

const OFFICE = "application/vnd.openxmlformats-officedocument";
const ZIP = "504b0304";
const OLE = "d0cf11e0a1b11ae1";
/** Extension → content type and the file's first bytes, in hex. */
const TYPES: Record<string, { mime: string; magic: RegExp; image?: true }> = {
  png: { mime: "image/png", magic: /^89504e470d0a1a0a/, image: true },
  jpg: { mime: "image/jpeg", magic: /^ffd8ff/, image: true },
  jpeg: { mime: "image/jpeg", magic: /^ffd8ff/, image: true },
  webp: { mime: "image/webp", magic: /^52494646.{8}57454250/, image: true },
  pdf: { mime: "application/pdf", magic: /^25504446/ },
  doc: { mime: "application/msword", magic: new RegExp(`^${OLE}`) },
  xls: { mime: "application/vnd.ms-excel", magic: new RegExp(`^${OLE}`) },
  ppt: { mime: "application/vnd.ms-powerpoint", magic: new RegExp(`^${OLE}`) },
  docx: { mime: `${OFFICE}.wordprocessingml.document`, magic: new RegExp(`^${ZIP}`) },
  xlsx: { mime: `${OFFICE}.spreadsheetml.sheet`, magic: new RegExp(`^${ZIP}`) },
  pptx: { mime: `${OFFICE}.presentationml.presentation`, magic: new RegExp(`^${ZIP}`) },
};

const bucket = () => getAdminSupabase()?.storage.from(BUCKET) ?? null;

/** False without SUPABASE_SERVICE_ROLE_KEY; the UI then hides file inputs. */
export const uploadsEnabled = () => getAdminSupabase() !== null;

const maxBytes = (folder: UploadFolder) =>
  folder === "payments" ? MAX_SCREENSHOT_BYTES : MAX_FILE_BYTES;

function typeFor(folder: UploadFolder, fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const type = Object.hasOwn(TYPES, ext) ? TYPES[ext] : null;
  return type && (folder !== "payments" || type.image) ? { ext, ...type } : null;
}

export async function createUpload(
  portal: Portal,
  folder: UploadFolder,
  body: Record<string, unknown>
): Promise<{ path: string; url: string; contentType: string } | { error: string }> {
  const storage = bucket();
  if (!storage) return { error: "File uploads are not set up yet." };
  const type = typeFor(folder, cleanText(body.name, 300));
  if (!type) {
    return {
      error:
        folder === "payments"
          ? "Please choose a PNG, JPG or WebP image."
          : "Please choose an image, PDF or Office document.",
    };
  }
  const size = Number(body.size);
  if (!(size > 0 && size <= maxBytes(folder))) {
    return { error: `Files can be up to ${maxBytes(folder) / 1024 / 1024} MB.` };
  }
  const path = `${portal.collectionId}/${folder}/${randomUUID()}.${type.ext}`;
  const { data, error } = await storage.createSignedUploadUrl(path);
  if (error) throw error;
  return { path, url: data.signedUrl, contentType: type.mime };
}

/**
 * Confirms that `value` ({ path, name }) names a file uploaded for this portal
 * and that its contents match its extension. Undefined means it is not valid.
 */
export async function acceptUpload(
  portal: Portal,
  folder: UploadFolder,
  value: unknown
): Promise<{ path: string; name: string } | undefined> {
  const storage = bucket();
  const { path, name } = (value ?? {}) as { path?: unknown; name?: unknown };
  if (!storage || typeof path !== "string") return undefined;
  const prefix = `${portal.collectionId}/${folder}/`;
  if (!path.startsWith(prefix) || !/^[0-9a-f-]{36}\.[a-z]+$/.test(path.slice(prefix.length))) {
    return undefined;
  }
  const type = typeFor(folder, path);
  const { data } = await storage.createSignedUrl(path, 60);
  if (!type || !data) return undefined;

  const res = await fetch(data.signedUrl, {
    headers: { Range: "bytes=0-15" },
    cache: "no-store",
  });
  const total = Number(
    res.headers.get("content-range")?.split("/")[1] ?? res.headers.get("content-length")
  );
  const chunk = (await res.body?.getReader().read())?.value ?? new Uint8Array();
  const head = Buffer.from(chunk.subarray(0, 16)).toString("hex");
  if (!res.ok || !(total <= maxBytes(folder)) || !type.magic.test(head)) {
    await storage.remove([path]);
    return undefined;
  }
  const label = cleanText(name, 200).replace(/[\\/"]/g, "_");
  return { path, name: label || `file.${type.ext}` };
}

/** Redirects to a signed URL. With `downloadAs` the browser saves the file. */
export async function redirectToFile(
  path: string,
  downloadAs?: string
): Promise<Response | null> {
  const { data } =
    (await bucket()?.createSignedUrl(path, SIGNED_URL_SECONDS, {
      download: downloadAs,
    })) ?? {};
  if (!data) return null;
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "no-store" },
  });
}

/** Best effort: rows cascade when a portal is deleted, files do not. */
export async function removeFiles(paths: (string | null)[]): Promise<void> {
  const list = paths.filter((p) => p !== null);
  if (list.length === 0) return;
  const { error } = (await bucket()?.remove(list)) ?? {};
  if (error) console.error("Portal file cleanup failed:", error);
}
