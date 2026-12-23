import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { syncRequestWithTask } from "@/lib/portal-admin";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const data: {
      title?: string;
      status?: "todo" | "in_progress" | "review" | "done";
      priority?: "low" | "medium" | "high" | "urgent";
      position?: number;
      dueDate?: Date | null;
    } = {};

    if (typeof body.title === "string" && body.title.trim()) {
      data.title = body.title.trim();
    }
    if (
      body.status === "todo" ||
      body.status === "in_progress" ||
      body.status === "review" ||
      body.status === "done"
    ) {
      data.status = body.status;
    }
    if (
      body.priority === "low" ||
      body.priority === "medium" ||
      body.priority === "high" ||
      body.priority === "urgent"
    ) {
      data.priority = body.priority;
    }
    if (body.position !== undefined && Number.isFinite(Number(body.position))) {
      data.position = Math.round(Number(body.position));
    }
    if (body.dueDate !== undefined) {
      data.dueDate = body.dueDate
        ? new Date(`${String(body.dueDate).slice(0, 10)}T12:00:00Z`)
        : null;
    }

    const updated = await prisma.workspaceTask.update({ where: { id }, data });
    if (data.status) await syncRequestWithTask(id, data.status, request.nextUrl.origin);
    return NextResponse.json({
      id: updated.id,
      collectionId: updated.collectionId,
      title: updated.title,
      status: updated.status,
      priority: updated.priority,
      position: updated.position,
      dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/workspace/tasks/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update task" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    await prisma.workspaceTask.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workspace/tasks/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete task" },
      { status: 500 }
    );
  }
}
