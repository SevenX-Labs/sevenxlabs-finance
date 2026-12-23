import {
  clientRoute,
  fail,
  logPortalActivity,
  readBody,
  reply,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";
import { listSharedFiles } from "@/lib/portal-data";
import { addSharedFile, deleteSharedFile } from "@/lib/portal-files";

export const GET = clientRoute(["showFiles"], async (portal) =>
  reply(await listSharedFiles(portal.id))
);

export const POST = clientRoute(["showFiles"], async (portal, request) => {
  if (!(await withinRateLimit(`${portal.id}:share`, 20))) return tooMany();
  const file = await addSharedFile(portal, "client", await readBody(request));
  if (!file) return fail(400, "That file could not be used. Try another one.");
  await logPortalActivity(portal.id, "uploaded_file", { title: file.fileName });
  return reply({ id: file.id }, 201);
});

/** Clients can only take back what they uploaded themselves. */
export const DELETE = clientRoute(["showFiles"], async (portal, request) => {
  const { fileId } = await readBody(request);
  return (await deleteSharedFile(portal, fileId, "client"))
    ? reply({ ok: true })
    : fail(404, "File not found.");
});
