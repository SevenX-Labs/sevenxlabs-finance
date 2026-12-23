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
  createdAt: Date;
  tasks: {
    id: string;
    collectionId: string;
    title: string;
    status: "todo" | "in_progress" | "done";
    priority: "low" | "medium" | "high";
    dueDate: Date | null;
    createdAt: Date;
  }[];
  notes: {
    id: string;
    collectionId: string;
    title: string;
    content: string;
    noteDate: Date;
    createdAt: Date;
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
  }[];
}) {
  return {
    id: col.id,
    name: col.name,
    description: col.description,
    color: col.color,
    kind: col.kind,
    createdAt: col.createdAt.toISOString(),
    tasks: col.tasks.map((t) => ({
      id: t.id,
      collectionId: t.collectionId,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      createdAt: t.createdAt.toISOString(),
    })),
    notes: col.notes.map((n) => ({
      id: n.id,
      collectionId: n.collectionId,
      title: n.title,
      content: n.content,
      noteDate: n.noteDate.toISOString(),
      createdAt: n.createdAt.toISOString(),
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
    })),
  };
}

export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const collections = await prisma.collection.findMany({
      include: {
        tasks: { orderBy: [{ status: "asc" }, { createdAt: "desc" }] },
        notes: { orderBy: { noteDate: "desc" } },
        links: { orderBy: { createdAt: "desc" } },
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
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: [{ kind: "asc" }, { name: "asc" }],
    });
    // Usernames and notes are part of the vault: withhold them while it is locked
    const vaultOpen = await isVaultUnlocked(auth.sessionId);
    return NextResponse.json(
      collections.map((c) =>
        vaultOpen
          ? serializeCollection(c)
          : {
              ...serializeCollection({ ...c, secrets: [] }),
              secretCount: c.secrets.length,
            }
      )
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

    if (!name) {
      return NextResponse.json(
        { error: "Collection name is required." },
        { status: 400 }
      );
    }

    const created = await prisma.collection.create({
      data: { name, description, color, kind },
      include: {
        tasks: true,
        notes: true,
        links: true,
        secrets: {
          select: {
            id: true,
            collectionId: true,
            service: true,
            username: true,
            url: true,
            notes: true,
            createdAt: true,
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
