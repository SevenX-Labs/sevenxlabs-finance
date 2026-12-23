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

/** Downloads a finished deliverable: ?deliverable=<id> */
export const GET = clientRoute(
  ["showDeliverables", "showFiles"],
  async (portal, request) => {
    const id = new URL(request.url).searchParams.get("deliverable");
    const item = isUuid(id)
      ? await prisma.portalDeliverable.findFirst({
          where: { id, portalId: portal.id, status: "completed" },
        })
      : null;
    if (!item?.filePath) return fail(404, "File not found.");
    if (!(await withinRateLimit(`${portal.id}:download`, 100))) return tooMany();
    const response = await redirectToFile(item.filePath, item.fileName ?? item.title);
    if (!response) return fail(404, "File not found.");
    await logPortalActivity(portal.id, "downloaded_file", {
      title: item.fileName ?? item.title,
    });
    return response;
  }
);
