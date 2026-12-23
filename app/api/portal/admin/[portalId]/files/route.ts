import { adminRoute, fail, readBody, reply } from "@/lib/portal-auth";
import { listSharedFiles } from "@/lib/portal-data";
import { addSharedFile, deleteSharedFile } from "@/lib/portal-files";

export const GET = adminRoute(async (portal) => reply(await listSharedFiles(portal.id)));

export const POST = adminRoute(async (portal, request) => {
  const file = await addSharedFile(portal, "admin", await readBody(request));
  return file
    ? reply({ id: file.id }, 201)
    : fail(400, "That file could not be used. Try another one.");
});

export const DELETE = adminRoute(async (portal, request) => {
  const { fileId } = await readBody(request);
  return (await deleteSharedFile(portal, fileId))
    ? reply({ ok: true })
    : fail(404, "File not found.");
});
