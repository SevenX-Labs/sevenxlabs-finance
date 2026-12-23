import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const collectionId = String(body.collectionId ?? "").trim();
    const label = String(body.label ?? "").trim();
    let url = String(body.url ?? "").trim();

    if (!collectionId || !label || !url) {
      return NextResponse.json(
        { error: "Collection, label, and URL are required." },
        { status: 400 }
      );
    }

    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }

    const created = await prisma.workspaceLink.create({
      data: { collectionId, label, url },
    });

    return NextResponse.json(
      {
        id: created.id,
        collectionId: created.collectionId,
        label: created.label,
        url: created.url,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/workspace/links failed:", error);
    return NextResponse.json(
      { error: "Failed to create link" },
      { status: 500 }
    );
  }
}
