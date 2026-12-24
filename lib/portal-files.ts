import "server-only";
import { randomUUID } from "node:crypto";
import type { Portal, PortalTaskRequest } from "@/lib/generated/prisma/client";
import {
  cleanText,
  FILE_PURPOSE_IDS,
  LIMITS,
  MAX_FILE_BYTES,
  MAX_SCREENSHOT_BYTES,
  pick,
} from "@/lib/portal";
import { isUuid } from "@/lib/portal-auth";
import { isUniqueViolation } from "@/lib/portal-admin";
import { prisma } from "@/lib/prisma";
import { getAdminSupabase } from "@/lib/supabase/server";

/**
 * Files go from the browser straight to Supabase Storage through a one-time
 * signed URL: Vercel rejects request bodies over 4.5 MB. What arrived is
 * checked when the form that refers to it is submitted.
 */
const BUCKET = "portal-attachments";
const SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

export type UploadFolder = "tasks" | "payments" | "deliverables" | "files";

const OFFICE = "application/vnd.openxmlformats-officedocument";
const ZIP = "504b0304";
const OLE = "d0cf11e0a1b11ae1";
/** Extension → content type and the file's first bytes, in hex. */
const TYPES: Record<string, { mime: string; magic: RegExp; image?: true; shared?: true; voice?: true }> = {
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
  webm: { mime: "audio/webm", magic: /^1a45dfa3/, voice: true },
  m4a: { mime: "audio/mp4", magic: /^.{8}66747970/, voice: true },
  ogg: { mime: "audio/ogg", magic: /^4f676753/, voice: true },
  zip: { mime: "application/zip", magic: new RegExp(`^${ZIP}`), shared: true },
};

const bucket = () => getAdminSupabase()?.storage.from(BUCKET) ?? null;

/** False without SUPABASE_SERVICE_ROLE_KEY; the UI then hides file inputs. */
export const uploadsEnabled = () => getAdminSupabase() !== null;

const maxBytes = (folder: UploadFolder) =>
  folder === "payments" ? MAX_SCREENSHOT_BYTES : MAX_FILE_BYTES;

function typeFor(folder: UploadFolder, fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const type = Object.hasOwn(TYPES, ext) ? TYPES[ext] : null;
  if (!type || (folder === "payments" && !type.image)) return null;
  if (folder !== "files" && type.shared) return null;
  if (folder !== "tasks" && type.voice) return null;
  return { ext, ...type };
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
          : `Please choose an image, PDF${folder === "files" ? ", zip" : ""} or Office document.`,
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
): Promise<{ path: string; name: string; size: number } | undefined> {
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
  return { path, name: label || `file.${type.ext}`, size: total };
}

/** Every file on a request, including the single one that older requests have. */
export function requestFiles(
  r: Pick<PortalTaskRequest, "attachments" | "attachmentPath" | "attachmentName">
): { path: string; name: string }[] {
  const files = r.attachments as { path: string; name: string }[];
  return r.attachmentPath
    ? [{ path: r.attachmentPath, name: r.attachmentName ?? "file" }, ...files]
    : files;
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

/** Adds an uploaded file to the Files section. Null when it cannot be used. */
export async function addSharedFile(
  portal: Portal,
  uploadedBy: "client" | "admin",
  body: Record<string, unknown>
): Promise<{ id: string; fileName: string; note: string } | null> {
  const file = await acceptUpload(portal, "files", body.attachment);
  if (!file) return null;
  // The name typed in the form, with the real extension kept on
  const ext = file.path.slice(file.path.lastIndexOf("."));
  const title = cleanText(body.title, 150).replace(/[\\/"]/g, "_");
  const fileName = !title
    ? file.name
    : title.toLowerCase().endsWith(ext)
      ? title
      : `${title}${ext}`;
  try {
    return await prisma.portalFile.create({
      data: {
        portalId: portal.id,
        uploadedBy,
        fileName,
        filePath: file.path,
        fileSize: file.size,
        note: cleanText(body.note, LIMITS.note),
        purpose: pick(FILE_PURPOSE_IDS, body.purpose) ?? "other",
      },
      select: { id: true, fileName: true, note: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return null; // the same upload, sent twice
    throw error;
  }
}

export async function deleteSharedFile(
  portal: Portal,
  id: unknown,
  uploadedBy?: "client"
): Promise<boolean> {
  if (!isUuid(id)) return false;
  const where = { id, portalId: portal.id, uploadedBy };
  const row = await prisma.portalFile.findFirst({ where });
  if (!row) return false;
  const { count } = await prisma.portalFile.deleteMany({ where });
  if (count) await removeFiles([row.filePath]);
  return count > 0;
}
