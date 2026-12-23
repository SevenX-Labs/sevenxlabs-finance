import {
  clientRoute,
  fail,
  isUuid,
  logPortalActivity,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";
import { redirectToFile } from "@/lib/portal-files";
import { prisma } from "@/lib/prisma";

/** ?deliverable=<id> or ?shared=<id>. With &view=1 it opens instead of saving. */
export const GET = clientRoute(["showFiles"], async (portal, request) => {
  const query = new URL(request.url).searchParams;
  const shared = query.get("shared");
  const deliverable = query.get("deliverable");
  let file: { path: string; name: string; own: boolean } | null = null;

  if (isUuid(shared)) {
    const row = await prisma.portalFile.findFirst({
      where: { id: shared, portalId: portal.id },
    });
    file = row && { path: row.filePath, name: row.fileName, own: row.uploadedBy === "client" };
  } else if (isUuid(deliverable)) {
    if (!portal.showDeliverables) return fail(403, "This is turned off for your portal.");
    const row = await prisma.portalDeliverable.findFirst({
      where: { id: deliverable, portalId: portal.id, status: "completed" },
    });
    file = row?.filePath
      ? { path: row.filePath, name: row.fileName ?? row.title, own: false }
      : null;
  }
  if (!file) return fail(404, "File not found.");
  if (!(await withinRateLimit(`${portal.id}:download`, 100))) return tooMany();
  const response = await redirectToFile(
    file.path,
    query.has("view") ? undefined : file.name
  );
  if (!response) return fail(404, "File not found.");
  if (!file.own) await logPortalActivity(portal.id, "downloaded_file", { title: file.name });
  return response;
});
