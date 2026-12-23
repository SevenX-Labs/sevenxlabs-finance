import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/vault-crypto";

export async function POST(request: NextRequest) {
  const auth = await authorize({ vault: true });
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const collectionId = String(body.collectionId ?? "").trim();
    const service = String(body.service ?? "").trim();
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    let url = String(body.url ?? "").trim();
    const notes = String(body.notes ?? "").trim();

    if (!collectionId || !service || !password) {
      return NextResponse.json(
        { error: "Collection, service name, and password are required." },
        { status: 400 }
      );
    }

    if (url && !/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }

    const encryptedPassword = encryptSecret(password);

    const created = await prisma.workspaceSecret.create({
      data: {
        collectionId,
        service,
        username,
        encryptedPassword,
        url,
        notes,
      },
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

    await logAudit(auth.userId, "vault.credential.created", {
      service: created.service,
    });
    return NextResponse.json(
      {
        ...created,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/workspace/vault failed:", error);
    return NextResponse.json(
      { error: "Failed to save vault secret. Check VAULT_SECRET env var." },
      { status: 500 }
    );
  }
}
