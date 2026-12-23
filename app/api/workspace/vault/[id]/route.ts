import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/vault-crypto";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize({ vault: true });
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const body = await request.json();

    const data: {
      service?: string;
      username?: string;
      encryptedPassword?: string;
      url?: string;
      notes?: string;
    } = {};

    if (typeof body.service === "string" && body.service.trim()) {
      data.service = body.service.trim();
    }
    if (typeof body.username === "string") {
      data.username = body.username.trim();
    }
    if (typeof body.password === "string" && body.password.length > 0) {
      data.encryptedPassword = encryptSecret(body.password);
    }
    if (typeof body.url === "string") {
      let url = body.url.trim();
      if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
      data.url = url;
    }
    if (typeof body.notes === "string") {
      data.notes = body.notes.trim();
    }

    const updated = await prisma.workspaceSecret.update({
      where: { id },
      data,
      select: {
        id: true,
        collectionId: true,
        service: true,
        username: true,
        url: true,
        notes: true,
        createdAt: true,
      },
    });

    await logAudit(auth.userId, "vault.credential.updated", {
      service: updated.service,
    });
    return NextResponse.json({
      ...updated,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/workspace/vault/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update vault entry" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize({ vault: true });
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const deleted = await prisma.workspaceSecret.delete({
      where: { id },
      select: { service: true },
    });
    await logAudit(auth.userId, "vault.credential.deleted", {
      service: deleted.service,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workspace/vault/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete vault entry" },
      { status: 500 }
    );
  }
}
