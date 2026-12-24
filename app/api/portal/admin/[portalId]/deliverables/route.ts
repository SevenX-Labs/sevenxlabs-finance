import type { Portal } from "@/lib/generated/prisma/client";
import { cleanText, LIMITS } from "@/lib/portal";
import { syncRequestWithTask } from "@/lib/portal-admin";
import { adminRoute, fail, isUuid, readBody, reply } from "@/lib/portal-auth";
import { acceptUpload, removeFiles } from "@/lib/portal-files";
import { notifyClient } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

/** What is shared, with feedback, plus finished tasks that could be shared. */
export const GET = adminRoute(async (portal) => {
  const [items, doneTasks] = await Promise.all([
    prisma.portalDeliverable.findMany({
      where: { portalId: portal.id },
      orderBy: { createdAt: "desc" },
      omit: { filePath: true },
      include: { feedback: { orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    prisma.workspaceTask.findMany({
      where: {
        collectionId: portal.collectionId,
        status: "done",
        portalDeliverables: { none: {} },
      },
      select: { id: true, title: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  ]);
  return reply({ items, doneTasks });
});

const find = (portal: Portal, id: unknown) =>
  isUuid(id)
    ? prisma.portalDeliverable.findFirst({ where: { id, portalId: portal.id } })
    : null;

/** Only finished work: there is nothing to look at before that. */
function announce(portal: Portal, title: string, note: string, request: Request) {
  if (!portal.showDeliverables) return;
  notifyClient(portal, "dashboard", new URL(request.url).origin, {
    heading: `Ready for you: ${title}`,
    lines: [
      `“${title}” is ready.${portal.allowFeedback ? " You can approve it or ask for changes in your portal." : ""}`,
      ...(note ? [note] : []),
    ],
    action: "Take a look",
  });
}

export const POST = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  const task = body.taskId
    ? await prisma.workspaceTask.findFirst({
        where: { id: cleanText(body.taskId, 60), collectionId: portal.collectionId },
      })
    : null;
  if (body.taskId && !task) return fail(400, "Task not found.");
  const title = cleanText(body.title, LIMITS.title) || task?.title.slice(0, LIMITS.title);
  if (!title) return fail(400, "Please choose a task or enter a title.");
  const linkUrl = cleanText(body.linkUrl, 500);
  if (linkUrl && !(URL.canParse(linkUrl) && /^https?:$/.test(new URL(linkUrl).protocol))) {
    return fail(400, "The link must start with https://");
  }
  const file = body.attachment
    ? await acceptUpload(portal, "deliverables", body.attachment)
    : null;
  if (file === undefined) return fail(400, "That file could not be used. Try another one.");
  const { id, status, note } = await prisma.portalDeliverable.create({
    data: {
      portalId: portal.id,
      taskId: task?.id,
      title,
      status: body.status === "in_progress" ? "in_progress" : "completed",
      filePath: file?.path,
      fileName: file?.name,
      fileSize: file?.size,
      linkUrl,
      note: cleanText(body.note, LIMITS.note),
    },
  });
  if (status === "completed") announce(portal, title, note, request);
  return reply({ id }, 201);
});

/** { status: "completed" } shares it (again); { reopen: true } resumes work. */
export const PATCH = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  const item = await find(portal, body.deliverableId);
  if (!item) return fail(404, "Deliverable not found.");

  if (body.reopen === true) {
    await prisma.portalDeliverable.update({
      where: { id: item.id },
      data: { status: "in_progress", clientStatus: "pending" },
    });
    if (item.taskId) {
      await prisma.workspaceTask.update({
        where: { id: item.taskId },
        data: { status: "in_progress" },
      });
      await syncRequestWithTask(
        item.taskId,
        "in_progress",
        new URL(request.url).origin
      );
    }
    return reply({ ok: true });
  }
  if (body.status !== "completed") return fail(400, "Invalid status.");
  const file = body.attachment
    ? await acceptUpload(portal, "deliverables", body.attachment)
    : null;
  if (file === undefined) return fail(400, "That file could not be used. Try another one.");
  await prisma.portalDeliverable.update({
    where: { id: item.id },
    data: {
      status: "completed",
      clientStatus: "pending",
      ...(file && { filePath: file.path, fileName: file.name, fileSize: file.size }),
    },
  });
  if (file) await removeFiles([item.filePath]);
  announce(portal, item.title, item.note, request);
  return reply({ ok: true });
});

export const DELETE = adminRoute(async (portal, request) => {
  const item = await find(portal, (await readBody(request)).deliverableId);
  if (!item) return fail(404, "Deliverable not found.");
  await prisma.portalDeliverable.delete({ where: { id: item.id } });
  await removeFiles([item.filePath]);
  return reply({ ok: true });
});
