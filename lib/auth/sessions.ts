import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Signs out specific sessions. authorize() enforces revokedAt immediately; the
 * Supabase session row is also removed so its refresh token stops working.
 */
export async function revokeSessions(
  userId: string,
  sessionIds: string[]
): Promise<number> {
  if (sessionIds.length === 0) return 0;
  const { count } = await prisma.userSession.updateMany({
    where: { userId, id: { in: sessionIds }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  try {
    await prisma.$executeRaw`
      DELETE FROM auth.sessions
      WHERE user_id = ${userId}::uuid AND id = ANY(${sessionIds}::uuid[])`;
  } catch (error) {
    console.error("Could not delete Supabase auth sessions:", error);
  }
  return count;
}
