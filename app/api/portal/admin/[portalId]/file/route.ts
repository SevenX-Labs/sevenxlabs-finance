import { adminRoute, fail, isUuid } from "@/lib/portal-auth";
import { redirectToFile } from "@/lib/portal-files";
import { prisma } from "@/lib/prisma";

/** ?request=<id>, ?submission=<id>, ?deliverable=<id> or ?shared=<id> */
export const GET = adminRoute(async (portal, request) => {
  const [[kind, id] = []] = new URL(request.url).searchParams;
  if (!isUuid(id)) return fail(404, "File not found.");
  const where = { id, portalId: portal.id };
  let file: { path: string | null; name?: string | null } | null = null;
  if (kind === "request") {
    const row = await prisma.portalTaskRequest.findFirst({ where });
    file = row && { path: row.attachmentPath, name: row.attachmentName };
  } else if (kind === "deliverable") {
    const row = await prisma.portalDeliverable.findFirst({ where });
    file = row && { path: row.filePath, name: row.fileName };
  } else if (kind === "shared") {
    const row = await prisma.portalFile.findFirst({ where });
    file = row && { path: row.filePath, name: row.fileName };
  } else if (kind === "submission") {
    const row = await prisma.portalPaymentSubmission.findFirst({ where });
    file = row && { path: row.screenshotPath }; // no name: open it in the tab
  }
  const response = file?.path
    ? await redirectToFile(file.path, file.name ?? undefined)
    : null;
  return response ?? fail(404, "File not found.");
});
