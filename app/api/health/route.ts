import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    // Pure read-only ping — keeps Supabase Postgres active without modifying any data
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        ok: true,
        status: "database_active",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/health failed:", error);
    return NextResponse.json(
      { ok: false, status: "database_error" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
