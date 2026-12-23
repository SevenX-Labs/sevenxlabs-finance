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

    // Checked before anything is sent
    if (!isEmailAllowed(email)) {
      return NextResponse.json(
        { error: "This email is not authorized." },
        { status: 403 }
      );
    }
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${request.nextUrl.origin}/auth/callback`,
      },
    });
    if (error) {
      console.error("Magic link send failed:", error.message);
      return NextResponse.json(
        {
          error:
            error.status === 429
              ? "Too many sign-in emails. Please wait a minute and try again."
              : "Failed to send login link. Please try again.",
        },
        { status: error.status === 429 ? 429 : 502 }
      );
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
