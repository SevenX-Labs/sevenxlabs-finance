import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { authorize } from "@/lib/auth/guard";
import { cleanPassword, cleanText, isEmail, LIMITS, passwordError, slugError } from "@/lib/portal";
import { fail, hashSecret, newAccess, readBody, reply } from "@/lib/portal-auth";
import { isUniqueViolation, PORTAL_SUMMARY, toSummary } from "@/lib/portal-admin";
import { prisma } from "@/lib/prisma";

/** All portals with their counts, and the collections that have none yet. */
export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const [portals, collections] = await Promise.all([
      prisma.portal.findMany({ include: PORTAL_SUMMARY, orderBy: { createdAt: "desc" } }),
      prisma.collection.findMany({
        where: { portal: null },
        select: { id: true, name: true, kind: true },
        orderBy: [{ kind: "asc" }, { name: "asc" }],
      }),
    ]);
    return reply({ portals: portals.map(toSummary), collections });
  } catch (error) {
    console.error("GET /api/portal/admin failed:", error);
    return fail(500, "Failed to load portals.");
  }
}

export async function POST(request: Request) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await readBody(request);
    const collectionId = cleanText(body.collectionId, 60);
    const slug = cleanText(body.slug, 60);
    const problem = slugError(slug);
    if (problem) return fail(400, problem);
    const collection = await prisma.collection.findUnique({
      where: { id: collectionId },
      select: { portal: { select: { id: true } } },
    });
    if (!collection) return fail(400, "Please choose a collection.");
    if (collection.portal) return fail(409, "This collection already has a portal.");

    const clientEmail = cleanText(body.clientEmail, 200);
    if (clientEmail && !isEmail(clientEmail)) return fail(400, "That email is not valid.");

    const password = cleanPassword(body.password);
    const weak = password ? passwordError(password) : null;
    if (weak) return fail(400, weak);

    const access = await newAccess();
    const created = await prisma.portal.create({
      data: {
        collectionId,
        userId: auth.userId,
        ...access.data,
        passwordHash: password ? await hashSecret(password) : null,
        slug,
        clientName: cleanText(body.clientName, LIMITS.name),
        clientEmail,
      },
      include: PORTAL_SUMMARY,
    });
    await logAudit(auth.userId, "portal.created", { slug });
    // The only time the code itself leaves the server
    return reply({ ...toSummary(created), accessCode: access.code }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) return fail(409, "That slug is already in use.");
    console.error("POST /api/portal/admin failed:", error);
    return fail(500, "Failed to create the portal.");
  }
}
