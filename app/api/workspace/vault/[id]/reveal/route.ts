import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/vault-crypto";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize({ vault: true });
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const secret = await prisma.workspaceSecret.findUnique({
      where: { id },
      select: { encryptedPassword: true, service: true },
    });

    if (!secret) {
      return NextResponse.json(
        { error: "Vault entry not found" },
        { status: 404 }
      );
    }

    const password = decryptSecret(secret.encryptedPassword);
    await logAudit(auth.userId, "vault.credential.viewed", {
      service: secret.service,
    });
    return NextResponse.json(
      { password },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("POST /api/workspace/vault/[id]/reveal failed:", error);
    return NextResponse.json(
      { error: "Failed to decrypt secret" },
      { status: 500 }
    );
  }
}
