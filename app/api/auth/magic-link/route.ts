import { NextRequest, NextResponse } from "next/server";
import { isEmailAllowed } from "@/lib/auth/allowlist";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getServerSupabase } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured) {
    return NextResponse.json(
      { error: "Sign-in is not configured." },
      { status: 503 }
    );
  }
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    // Same answer either way, so this can't be used to discover who has access
    if (isEmailAllowed(email)) {
      const supabase = await getServerSupabase();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${request.nextUrl.origin}/auth/callback`,
        },
      });
      if (error) console.error("Magic link send failed:", error.message);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/auth/magic-link failed:", error);
    return NextResponse.json(
      { error: "Failed to send login link" },
      { status: 500 }
    );
  }
}
