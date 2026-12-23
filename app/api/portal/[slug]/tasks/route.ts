import { cleanText, LIMITS, pick, REQUEST_PRIORITIES, REQUEST_TYPE_IDS } from "@/lib/portal";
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
  const items = (Array.isArray(body.items) ? body.items : [])
    .slice(0, LIMITS.items)
    .map((item) => cleanText(item, LIMITS.item))
    .filter(Boolean);
  if (items.length === 0) return fail(400, "Please add at least one item.");
  if (!(await withinRateLimit(`${portal.id}:task`, 10))) return tooMany();

  const file = body.attachment
    ? await acceptUpload(portal, "tasks", body.attachment)
    : null;
  if (file === undefined) return fail(400, "That file could not be used. Try another one.");

  const type = pick(REQUEST_TYPE_IDS, body.type) ?? "other";
  const { id } = await prisma.portalTaskRequest.create({
    data: {
      portalId: portal.id,
      type,
      title,
      items,
      priority: pick(REQUEST_PRIORITIES, body.priority) ?? "normal",
      attachmentPath: file?.path,
      attachmentName: file?.name,
    },
  });
  await logPortalActivity(
    portal.id,
    type === "other" ? "submitted_task" : `submitted_task_${type}`,
    { title }
  );
  return reply({ id }, 201);
});
