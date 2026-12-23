import { NextResponse } from "next/server";
import { getAllowedEmails } from "@/lib/auth/allowlist";
import { authorize } from "@/lib/auth/guard";

export async function GET() {
  const auth = await authorize({ admin: true });
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json(getAllowedEmails(), {
    headers: { "Cache-Control": "no-store" },
  });
}
