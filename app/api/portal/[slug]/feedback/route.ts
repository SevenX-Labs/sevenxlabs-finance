import { cleanText, FEEDBACK_TYPES, LIMITS, pick } from "@/lib/portal";
import {
  clientRoute,
  fail,
  isUuid,
  logPortalActivity,
  readBody,
  reply,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";
import { getClientName } from "@/lib/portal-data";
import { notifyAdmin } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

export const POST = clientRoute(
  ["showDeliverables", "allowFeedback"],
  async (portal, request) => {
    const body = await readBody(request);
    const type = pick(FEEDBACK_TYPES, body.feedbackType);
    const comment = cleanText(body.comment, LIMITS.reason);
    if (!type || !isUuid(body.deliverableId)) return fail(400, "Invalid feedback.");
    if (type === "changes_requested" && !comment) {
      return fail(400, "Please describe the changes you need.");
    }
    if (!(await withinRateLimit(`${portal.id}:feedback`, 30))) return tooMany();

    const id = body.deliverableId;
    const title = await prisma.$transaction(async (tx) => {
      // Only finished work, and only once until it is shared again
      const { count } = await tx.portalDeliverable.updateMany({
        where: { id, portalId: portal.id, status: "completed", clientStatus: "pending" },
        data: { clientStatus: type },
      });
      if (count === 0) return null;
      await tx.portalFeedback.create({
        data: { portalId: portal.id, deliverableId: id, feedbackType: type, comment },
      });
      const row = await tx.portalDeliverable.findUniqueOrThrow({ where: { id } });
      return row.title;
    });
    if (title === null) return fail(409, "This deliverable is not waiting for feedback.");
    await logPortalActivity(
      portal.id,
      type === "approved" ? "approved_deliverable" : "requested_changes",
      { title }
    );
    const client = await getClientName(portal);
    notifyAdmin(
      type === "approved"
        ? `${client} approved: ${title}`
        : `${client} asked for changes: ${title}`,
      [
        ["Client", client],
        ["Deliverable", title],
        ...(comment ? [["Comment", comment] as const] : []),
      ],
      { label: "Open SevenX Workspace", url: `${new URL(request.url).origin}/` }
    );
    return reply({ ok: true }, 201);
  }
);
