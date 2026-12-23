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
    const data: { label?: string; url?: string } = {};

    if (typeof body.label === "string" && body.label.trim()) {
      data.label = body.label.trim();
    }
    if (typeof body.url === "string" && body.url.trim()) {
      let url = body.url.trim();
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      data.url = url;
    }

    const updated = await prisma.workspaceLink.update({ where: { id }, data });
    return NextResponse.json({
      id: updated.id,
      collectionId: updated.collectionId,
      label: updated.label,
      url: updated.url,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/workspace/links/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update link" },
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
    await prisma.workspaceLink.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workspace/links/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete link" },
      { status: 500 }
    );
  }
}
