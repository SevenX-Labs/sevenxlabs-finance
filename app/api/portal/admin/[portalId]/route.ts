import { logAudit } from "@/lib/audit";
import type { Prisma } from "@/lib/generated/prisma/client";
import {
  cleanPassword,
  cleanText,
  isEmail,
  LIMITS,
  passwordError,
  pick,
  PORTAL_PERMISSIONS,
  PROJECT_STATUSES,
  slugError,
  type PortalPermission,
} from "@/lib/portal";
import {
  adminRoute,
  clearLoginLimits,
  createToken,
  fail,
  hashPassword,
  readBody,
  reply,
} from "@/lib/portal-auth";
import { isUniqueViolation, PORTAL_SUMMARY, toSummary } from "@/lib/portal-admin";
import { getPaymentTotals } from "@/lib/portal-data";
import { removeFiles, requestFiles, uploadsEnabled } from "@/lib/portal-files";
import { prisma } from "@/lib/prisma";

const load = (id: string) =>
  prisma.portal.findUniqueOrThrow({ where: { id }, include: PORTAL_SUMMARY });

export const GET = adminRoute(async (portal) => {
  const [row, totalRequests, payments] = await Promise.all([
    load(portal.id),
    prisma.portalTaskRequest.count({ where: { portalId: portal.id } }),
    getPaymentTotals(portal),
  ]);
  return reply({
    ...toSummary(row),
    uploadsEnabled: uploadsEnabled(),
    stats: { totalRequests, ...payments },
  });
});

export const PATCH = adminRoute(async (portal, request, auth) => {
  const body = await readBody(request);
  const data: Prisma.PortalUpdateInput = {};

  for (const key of Object.keys(PORTAL_PERMISSIONS) as PortalPermission[]) {
    if (typeof body[key] === "boolean") data[key] = body[key];
  }
  if (typeof body.isActive === "boolean") data.isActive = body.isActive;
  if (body.slug !== undefined) {
    const slug = cleanText(body.slug, 60);
    const problem = slugError(slug);
    if (problem) return fail(400, problem);
    data.slug = slug;
  }
  if (body.welcomeMessage !== undefined) {
    data.welcomeMessage = cleanText(body.welcomeMessage, LIMITS.welcome);
  }
  if (body.projectStatus !== undefined) {
    data.projectStatus = pick(PROJECT_STATUSES, body.projectStatus);
  }
  if (body.expiresOn !== undefined) {
    // Open until the end of that day in India
    const date = body.expiresOn ? new Date(`${body.expiresOn}T23:59:59+05:30`) : null;
    if (date && Number.isNaN(date.getTime())) return fail(400, "Invalid expiry date.");
    data.expiresAt = date;
  }
  if (body.clientName !== undefined) {
    data.clientName = cleanText(body.clientName, LIMITS.name);
  }
  if (body.clientEmail !== undefined) {
    const email = cleanText(body.clientEmail, 200);
    if (email && !isEmail(email)) return fail(400, "That email is not valid.");
    data.clientEmail = email;
  }
  // null: the client registers again, with a new link
  if (body.password !== undefined) {
    const password = cleanPassword(body.password);
    const problem = body.password === null ? null : passwordError(password);
    if (problem) return fail(400, problem);
    data.passwordHash = body.password === null ? null : await hashPassword(password);
    if (body.password === null) data.claimedAt = null;
    // Ends every session and any link that was sent to register
    data.token = createToken();
  }
  const fields = Object.keys(data);
  if (fields.length === 0) return fail(400, "Nothing to change.");

  try {
    await prisma.portal.update({
      where: { id: portal.id },
      // Browsers that were just signed out should not keep getting news
      data: data.token ? { ...data, pushDevices: { deleteMany: {} } } : data,
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(409, "That slug is already in use.");
    throw error;
  }
  if (data.token) await clearLoginLimits(portal.id);
  await logAudit(
    auth.userId,
    data.token
      ? data.passwordHash
        ? "portal.login.changed"
        : "portal.login.reset"
      : "portal.updated",
    { slug: portal.slug, fields }
  );
  return reply(toSummary(await load(portal.id)));
});

export const DELETE = adminRoute(async (portal, _request, auth) => {
  const where = { portalId: portal.id };
  const [requests, deliverables, submissions, files] = await Promise.all([
    prisma.portalTaskRequest.findMany({
      where,
      select: { attachments: true, attachmentPath: true, attachmentName: true },
    }),
    prisma.portalDeliverable.findMany({ where, select: { filePath: true } }),
    prisma.portalPaymentSubmission.findMany({ where, select: { screenshotPath: true } }),
    prisma.portalFile.findMany({ where, select: { filePath: true } }),
  ]);
  await prisma.portal.delete({ where: { id: portal.id } });
  await removeFiles([
    ...requests.flatMap((r) => requestFiles(r).map((f) => f.path)),
    ...deliverables.map((d) => d.filePath),
    ...submissions.map((s) => s.screenshotPath),
    ...files.map((f) => f.filePath),
  ]);
  await logAudit(auth.userId, "portal.deleted", { slug: portal.slug });
  return reply({ ok: true });
});
