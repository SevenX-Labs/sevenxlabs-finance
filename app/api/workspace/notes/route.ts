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
    const content = String(body.content ?? "").trim();
    const noteDate = body.noteDate
      ? new Date(`${String(body.noteDate).slice(0, 10)}T12:00:00Z`)
      : new Date();

    if (!collectionId || !title) {
      return NextResponse.json(
        { error: "Collection and note title are required." },
        { status: 400 }
      );
    }

    const created = await prisma.workspaceNote.create({
      data: { collectionId, title, content, noteDate },
    });

    return NextResponse.json(
      {
        id: created.id,
        collectionId: created.collectionId,
        title: created.title,
        content: created.content,
        noteDate: created.noteDate.toISOString(),
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/workspace/notes failed:", error);
    return NextResponse.json(
      { error: "Failed to create note" },
      { status: 500 }
    );
  }
}
