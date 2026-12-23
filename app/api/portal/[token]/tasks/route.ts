import { cleanText, LIMITS, pick, REQUEST_PRIORITIES } from "@/lib/portal";
import {
  clientRoute,
  fail,
  logPortalActivity,
  readBody,
  reply,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";
import { getPortalData } from "@/lib/portal-data";
import { acceptUpload } from "@/lib/portal-files";
import { prisma } from "@/lib/prisma";

export const GET = clientRoute(["allowTaskRequests"], async (portal) =>
  reply((await getPortalData(portal)).requests)
);

export const POST = clientRoute(["allowTaskRequests"], async (portal, request) => {
  const body = await readBody(request);
  const title = cleanText(body.title, LIMITS.title);
  if (!title) return fail(400, "Please enter a title.");
  if (!(await withinRateLimit(`${portal.id}:task`, 10))) return tooMany();

  const file = body.attachment
    ? await acceptUpload(portal, "tasks", body.attachment)
    : null;
  if (file === undefined) return fail(400, "That file could not be used. Try another one.");

  const { id } = await prisma.portalTaskRequest.create({
    data: {
      portalId: portal.id,
      title,
      description: cleanText(body.description, LIMITS.description),
      priority: pick(REQUEST_PRIORITIES, body.priority) ?? "normal",
      attachmentPath: file?.path,
      attachmentName: file?.name,
    },
  });
  await logPortalActivity(portal.id, "submitted_task", { title });
  return reply({ id }, 201);
});
