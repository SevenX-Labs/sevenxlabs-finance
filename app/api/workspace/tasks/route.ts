import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const collectionId = String(body.collectionId ?? "").trim();
    const title = String(body.title ?? "").trim();
    const priority: "low" | "medium" | "high" =
      body.priority === "low" || body.priority === "high"
        ? body.priority
        : "medium";
    const status: "todo" | "in_progress" | "done" =
      body.status === "in_progress" || body.status === "done"
        ? body.status
        : "todo";
    const dueDate = body.dueDate
      ? new Date(`${String(body.dueDate).slice(0, 10)}T12:00:00Z`)
      : null;

    if (!collectionId || !title) {
      return NextResponse.json(
        { error: "Collection and task title are required." },
        { status: 400 }
      );
    }

    const created = await prisma.workspaceTask.create({
      data: { collectionId, title, status, priority, dueDate },
    });

    return NextResponse.json(
      {
        id: created.id,
        collectionId: created.collectionId,
        title: created.title,
        status: created.status,
        priority: created.priority,
        dueDate: created.dueDate ? created.dueDate.toISOString() : null,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/workspace/tasks failed:", error);
    return NextResponse.json(
      { error: "Failed to create task" },
      { status: 500 }
    );
  }
}
