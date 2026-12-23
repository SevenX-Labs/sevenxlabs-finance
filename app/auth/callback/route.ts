import { NextRequest, NextResponse } from "next/server";
import { isEmailAllowed } from "@/lib/auth/allowlist";
import { logAudit } from "@/lib/audit";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getServerSupabase } from "@/lib/supabase/server";

/** Magic link lands here. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = (reason: string) =>
    NextResponse.redirect(`${origin}/auth/login?error=${reason}`);

  const code = searchParams.get("code");
  if (!isSupabaseConfigured || !code) return fail("link");

  const supabase = await getServerSupabase();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail("link");

  if (!isEmailAllowed(data.user.email)) {
    await logAudit(data.user.id, "auth.login.failed", {
      reason: "email_not_allowed",
    });
    await supabase.auth.signOut({ scope: "local" });
    return fail("access");
  }

  await logAudit(data.user.id, "auth.login.magic_link");
  const { data: passkeys, error: passkeyError } =
    await supabase.auth.passkey.list();
  const needsPasskey =
    !passkeyError &&
    passkeys.length === 0 &&
    !request.cookies.has("sx-passkey-offered");
  return NextResponse.redirect(
    `${origin}${needsPasskey ? "/auth/setup-passkey" : "/"}`
  );
}
