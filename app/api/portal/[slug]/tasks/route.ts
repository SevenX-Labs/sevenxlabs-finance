import {
  cleanText,
  LIMITS,
  pick,
  REQUEST_PRIORITIES,
  REQUEST_TYPE_IDS,
  untitledRequest,
} from "@/lib/portal";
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
import { notifyAdmin } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

export const GET = clientRoute(["allowTaskRequests"], async (portal) =>
  reply((await getPortalData(portal)).requests)
);

export const POST = clientRoute(["allowTaskRequests"], async (portal, request) => {
  const body = await readBody(request);
  const type = pick(REQUEST_TYPE_IDS, body.type) ?? "other";
  const uploads: unknown[] = Array.isArray(body.attachments) ? body.attachments : [];
  // A screenshot or voice note can speak for itself
  const title =
    cleanText(body.title, LIMITS.title) || (uploads.length > 0 ? untitledRequest(type) : "");
  if (!title) return fail(400, "Please enter a title.");
  const items = (Array.isArray(body.items) ? body.items : [])
    .slice(0, LIMITS.items)
    .map((item) => cleanText(item, LIMITS.item))
    .filter(Boolean);
  if (items.length === 0 && uploads.length === 0) return fail(400, "Please add at least one item.");
  if (uploads.length > LIMITS.attachments) {
    return fail(400, `You can attach up to ${LIMITS.attachments} files.`);
  }
  if (!(await withinRateLimit(`${portal.id}:task`, 10))) return tooMany();

  const files = await Promise.all(
    uploads.map(async (upload) => ({ upload, file: await acceptUpload(portal, "tasks", upload) }))
  );
  const bad = files.find((f) => !f.file);
  if (bad) {
    const name = cleanText((bad.upload as { name?: unknown } | null)?.name, 200);
    return fail(400, `${name ? `“${name}”` : "A file"} could not be used. Please remove it.`);
  }

  const { id } = await prisma.portalTaskRequest.create({
    data: {
      portalId: portal.id,
      type,
      title,
      items,
      priority: pick(REQUEST_PRIORITIES, body.priority) ?? "normal",
      attachments: files.flatMap(({ file }) =>
        file ? [{ path: file.path, name: file.name }] : []
      ),
    },
  });
  await logPortalActivity(
    portal.id,
    type === "other" ? "submitted_task" : `submitted_task_${type}`,
    { title }
  );
  const priority = pick(REQUEST_PRIORITIES, body.priority) ?? "normal";
  const clientLabel = portal.clientName || portal.slug;
  const origin = new URL(request.url).origin;
  const urgentTag = priority === "high" ? "🔥 Urgent · " : "";
  notifyAdmin(
    `${urgentTag}New ${type} request from ${clientLabel}: ${title}`,
    [
      `Client: ${clientLabel}`,
      `Type: ${type}${priority === "high" ? " (Urgent)" : ""}`,
      `Title: ${title}`,
      ...(items.length > 0 ? [`Items (${items.length}): ${items.join(" · ")}`] : []),
      ...(files.length > 0 ? [`Attachments: ${files.length} file(s)`] : []),
    ],
    { label: "Open SevenX Workspace", url: `${origin}/` }
  );
  return reply({ id }, 201);
});
