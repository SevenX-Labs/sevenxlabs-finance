import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    let collectionId: string | undefined;
    try {
      const body = await request.json();
      if (typeof body?.collectionId === "string" && body.collectionId.trim()) {
        collectionId = body.collectionId.trim();
      }
    } catch {
      // Empty body means sync all client collections
    }

    const collections = await prisma.collection.findMany({
      where: collectionId ? { id: collectionId } : undefined,
      select: { id: true, name: true },
    });

    if (collectionId && collections.length === 0) {
      return NextResponse.json(
        { error: "Collection not found" },
        { status: 404 }
      );
    }

    const now = new Date();
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
    );

    let created = 0;
    let updated = 0;

    for (const col of collections) {
      const [invoices, existingPayments] = await Promise.all([
        prisma.invoice.findMany({
          where: { client: { equals: col.name, mode: "insensitive" } },
          orderBy: { issuedAt: "desc" },
        }),
        prisma.retainerPayment.findMany({
          where: { collectionId: col.id },
          select: {
            id: true,
            referenceNumber: true,
            status: true,
            paidDate: true,
            amount: true,
            dueDate: true,
            notes: true,
          },
        }),
      ]);

      const byRef = new Map<string, (typeof existingPayments)[number]>();
      for (const p of existingPayments) {
        if (p.referenceNumber.trim()) {
          byRef.set(p.referenceNumber.trim().toLowerCase(), p);
        }
      }

      for (const inv of invoices) {
        const refKey = inv.invoiceNumber.trim().toLowerCase();
        const dueDate = inv.dueAt ?? inv.issuedAt;
        const paidDate =
          inv.status === "Paid"
            ? (inv.paidAt ?? inv.dueAt ?? inv.issuedAt)
            : null;
        const derivedStatus: "paid" | "overdue" | "pending" =
          inv.status === "Paid"
            ? "paid"
            : dueDate.getTime() < todayStart.getTime()
              ? "overdue"
              : "pending";

        const existing = byRef.get(refKey);
        if (!existing) {
          await prisma.retainerPayment.create({
            data: {
              collectionId: col.id,
              amount: inv.amount,
              currency: "INR",
              dueDate,
              paidDate,
              status: derivedStatus,
              paymentMethod: "bank_transfer",
              referenceNumber: inv.invoiceNumber,
              notes: inv.description,
            },
          });
          created += 1;
        } else {
          const needsUpdate =
            existing.status !== derivedStatus ||
            existing.amount !== inv.amount ||
            existing.notes !== inv.description ||
            (existing.paidDate?.getTime() ?? null) !==
              (paidDate?.getTime() ?? null) ||
            existing.dueDate.getTime() !== dueDate.getTime();

          if (needsUpdate) {
            await prisma.retainerPayment.update({
              where: { id: existing.id },
              data: {
                amount: inv.amount,
                dueDate,
                paidDate,
                status: derivedStatus,
                notes: inv.description,
              },
            });
            updated += 1;
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      created,
      updated,
      collectionsSynced: collections.length,
    });
  } catch (error) {
    console.error("POST /api/workspace/retainers/sync-invoices failed:", error);
    return NextResponse.json(
      { error: "Failed to sync from invoices" },
      { status: 500 }
    );
  }
}
