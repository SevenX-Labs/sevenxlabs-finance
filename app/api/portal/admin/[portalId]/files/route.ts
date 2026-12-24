import { adminRoute, fail, readBody, reply } from "@/lib/portal-auth";
import { listSharedFiles } from "@/lib/portal-data";
import { addSharedFile, deleteSharedFile } from "@/lib/portal-files";
import { notifyClient } from "@/lib/portal-notify";

export const GET = adminRoute(async (portal) => reply(await listSharedFiles(portal.id)));

export const POST = adminRoute(async (portal, request) => {
  const file = await addSharedFile(portal, "admin", await readBody(request));
  if (!file) return fail(400, "That file could not be used. Try another one.");
  if (portal.showFiles) {
    notifyClient(portal, "files", new URL(request.url).origin, {
      heading: `New file: ${file.fileName}`,
      lines: ["SevenX Labs shared a file with you.", ...(file.note ? [file.note] : [])],
      action: "Open your files",
    });
  }
  return reply({ id: file.id }, 201);
});

export const DELETE = adminRoute(async (portal, request) => {
  const { fileId } = await readBody(request);
  return (await deleteSharedFile(portal, fileId))
    ? reply({ ok: true })
    : fail(404, "File not found.");
});
