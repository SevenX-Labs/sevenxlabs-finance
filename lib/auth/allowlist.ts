/**
 * The finance data is shared by the whole agency, not split per user, and
 * Supabase lets anyone holding the public anon key create an account. So a
 * valid session is not enough: the email must also be listed in
 * ALLOWED_EMAILS (comma-separated). An empty list lets nobody in.
 */
export function isEmailAllowed(email: string | undefined | null): boolean {
  if (!email) return false;
  return getAllowedEmails().includes(email.trim().toLowerCase());
}

export function getAllowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}
