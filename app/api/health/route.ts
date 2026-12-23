import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const vaultConfigured = Boolean(
    process.env.VAULT_SECRET && process.env.VAULT_SECRET.length >= 16
  );

  try {
    // Pure read-only ping — keeps Supabase Postgres active without modifying any data
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        ok: true,
        status: "database_active",
        vaultConfigured,
        version: "1.0.0",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/health failed:", error);
    return NextResponse.json(
      {
        ok: false,
        status: "database_error",
        vaultConfigured,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
