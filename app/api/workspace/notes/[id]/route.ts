import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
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
    const data: { title?: string; content?: string; noteDate?: Date } = {};

    if (typeof body.title === "string" && body.title.trim()) {
      data.title = body.title.trim();
    }
    if (typeof body.content === "string") {
      data.content = body.content.trim();
    }
    if (body.noteDate) {
      data.noteDate = new Date(`${String(body.noteDate).slice(0, 10)}T12:00:00Z`);
    }

    const updated = await prisma.workspaceNote.update({ where: { id }, data });
    return NextResponse.json({
      id: updated.id,
      collectionId: updated.collectionId,
      title: updated.title,
      content: updated.content,
      noteDate: updated.noteDate.toISOString(),
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/workspace/notes/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update note" },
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
    await prisma.workspaceNote.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workspace/notes/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete note" },
      { status: 500 }
    );
  }
}
