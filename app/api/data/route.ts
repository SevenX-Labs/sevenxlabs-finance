import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const RECENT_AUTH_SECONDS = 5 * 60;

/** Deletes all finance, workspace and vault data. The account itself stays. */
export async function DELETE(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json().catch(() => ({}));
    if (body.confirm !== "DELETE") {
      return NextResponse.json({ error: 'Type "DELETE" to confirm.' }, { status: 400 });
    }
    if (Date.now() / 1000 - auth.authenticatedAt > RECENT_AUTH_SECONDS) {
      return NextResponse.json(
        { error: "Sign in again to confirm it is you.", code: "reauth_required" },
        { status: 403 }
      );
    }
    // Deleting collections cascades to tasks, notes, links and vault entries
    const [invoices, expenses, collections] = await prisma.$transaction([
      prisma.invoice.deleteMany(),
      prisma.expense.deleteMany(),
      prisma.collection.deleteMany(),
    ]);
    await logAudit(auth.userId, "data.deleted", {
      invoices: invoices.count,
      expenses: expenses.count,
      collections: collections.count,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/data failed:", error);
    return NextResponse.json({ error: "Failed to delete data" }, { status: 500 });
  }
}
