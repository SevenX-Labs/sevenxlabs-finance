import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { isVaultUnlocked } from "@/lib/auth/vault-cookie";
import { prisma } from "@/lib/prisma";

function serializeCollection(col: {
  id: string;
  name: string;
  description: string;
  color: string;
  kind: "client" | "internal" | "custom";
  retainerAmount: number;
  retainerCurrency: string;
  retainerDueDay: number;
  retainerCycle: "monthly" | "quarterly" | "yearly";
  createdAt: Date;
  updatedAt: Date;
  tasks: {
    id: string;
    collectionId: string;
    title: string;
    status: "todo" | "in_progress" | "review" | "done";
    priority: "low" | "medium" | "high" | "urgent";
    position: number;
    dueDate: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }[];
  notes: {
    id: string;
    collectionId: string;
    title: string;
    content: string;
    noteDate: Date;
    createdAt: Date;
    updatedAt: Date;
  }[];
  links: {
    id: string;
    collectionId: string;
    label: string;
    url: string;
    createdAt: Date;
  }[];
  secrets: {
    id: string;
    collectionId: string;
    service: string;
    username: string;
    url: string;
    notes: string;
    createdAt: Date;
    updatedAt: Date;
  }[];
  retainerPayments: {
    id: string;
    collectionId: string;
    amount: number;
    currency: string;
    dueDate: Date;
    paidDate: Date | null;
    status: "pending" | "paid" | "overdue" | "partial";
    paymentMethod: string;
    referenceNumber: string;
    notes: string;
    createdAt: Date;
    updatedAt: Date;
  }[];
}) {
  return {
    id: col.id,
    name: col.name,
    description: col.description,
    color: col.color,
    kind: col.kind,
    retainerAmount: col.retainerAmount,
    retainerCurrency: col.retainerCurrency,
    retainerDueDay: col.retainerDueDay,
    retainerCycle: col.retainerCycle,
    createdAt: col.createdAt.toISOString(),
    updatedAt: col.updatedAt.toISOString(),
    tasks: col.tasks.map((t) => ({
      id: t.id,
      collectionId: t.collectionId,
      title: t.title,
      status: t.status,
      priority: t.priority,
      position: t.position,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    notes: col.notes.map((n) => ({
      id: n.id,
      collectionId: n.collectionId,
      title: n.title,
      content: n.content,
      noteDate: n.noteDate.toISOString(),
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
    })),
    links: col.links.map((l) => ({
      id: l.id,
      collectionId: l.collectionId,
      label: l.label,
      url: l.url,
      createdAt: l.createdAt.toISOString(),
    })),
    secrets: col.secrets.map((s) => ({
      id: s.id,
      collectionId: s.collectionId,
      service: s.service,
      username: s.username,
      url: s.url,
      notes: s.notes,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
    retainerPayments: col.retainerPayments.map((p) => ({
      id: p.id,
      collectionId: p.collectionId,
      amount: p.amount,
      currency: p.currency,
      dueDate: p.dueDate.toISOString(),
      paidDate: p.paidDate ? p.paidDate.toISOString() : null,
      status: p.status,
      paymentMethod: p.paymentMethod,
      referenceNumber: p.referenceNumber,
      notes: p.notes,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
  };
}

export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    // Tasks that came from a client's portal. Optional: the board works without
    const clientRequests = prisma.portalTaskRequest
      .findMany({
        where: { linkedTaskId: { not: null } },
        select: { linkedTaskId: true, type: true, description: true, items: true },
      })
      .catch(() => []);
    const collections = await prisma.collection.findMany({
      include: {
        tasks: {
          orderBy: [{ status: "asc" }, { position: "asc" }, { createdAt: "desc" }],
        },
        notes: { orderBy: { noteDate: "desc" } },
        links: { orderBy: { createdAt: "desc" } },
        retainerPayments: { orderBy: { dueDate: "desc" } },
        // Never select encryptedPassword in list responses
        secrets: {
          select: {
            id: true,
            collectionId: true,
            service: true,
            username: true,
            url: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
    });
    // Usernames and notes are part of the vault: withhold them while it is locked
    const vaultOpen = await isVaultUnlocked(auth.sessionId);
    const requestByTask = new Map(
      (await clientRequests).map((r) => [
        r.linkedTaskId,
        {
          type: r.type,
          description: [...(r.items as string[]).map((i) => `• ${i}`), r.description]
            .filter(Boolean)
            .join("\n"),
        },
      ])
    );
    return NextResponse.json(
      collections.map((c) => {
        const body = serializeCollection(vaultOpen ? c : { ...c, secrets: [] });
        return {
          ...body,
          tasks: body.tasks.map((t) => ({ ...t, clientRequest: requestByTask.get(t.id) })),
          ...(!vaultOpen && { secretCount: c.secrets.length }),
        };
      })
    );
  } catch (error) {
    console.error("GET /api/workspace/collections failed:", error);
    return NextResponse.json(
      { error: "Failed to load collections" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const color = String(body.color ?? "#09090B").trim() || "#09090B";
    const kind: "client" | "internal" | "custom" =
      body.kind === "internal" || body.kind === "custom" ? body.kind : "client";
    const retainerAmount = Math.max(0, Math.round(Number(body.retainerAmount) || 0));
    const retainerDueDay = Math.max(
      1,
      Math.min(31, Math.round(Number(body.retainerDueDay) || 1))
    );
    const retainerCycle: "monthly" | "quarterly" | "yearly" =
      body.retainerCycle === "quarterly" || body.retainerCycle === "yearly"
        ? body.retainerCycle
        : "monthly";

    if (!name) {
      return NextResponse.json(
        { error: "Collection name is required." },
        { status: 400 }
      );
    }

    const created = await prisma.collection.create({
      data: {
        name,
        description,
        color,
        kind,
        retainerAmount,
        retainerDueDay,
        retainerCycle,
      },
      include: {
        tasks: true,
        notes: true,
        links: true,
        retainerPayments: true,
        secrets: {
          select: {
            id: true,
            collectionId: true,
            service: true,
            username: true,
            url: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    return NextResponse.json(serializeCollection(created), { status: 201 });
  } catch (error) {
    console.error("POST /api/workspace/collections failed:", error);
    return NextResponse.json(
      { error: "Failed to create collection (name may already exist)." },
      { status: 500 }
    );
  }
}
