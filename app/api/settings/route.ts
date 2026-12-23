import { NextRequest, NextResponse } from "next/server";
import { authorize, type AuthContext } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  ACCENTS,
  AUTO_LOCK_OPTIONS,
  CURRENCIES,
  FY_START_OPTIONS,
  THEMES,
} from "@/lib/settings";

const oneOf = (options: readonly unknown[]) => (v: unknown) => options.includes(v);
const isBool = (v: unknown) => typeof v === "boolean";
const isText = (v: unknown) => typeof v === "string" && v.trim().length <= 120;

const PROFILE_FIELDS: Record<string, (v: unknown) => boolean> = {
  name: isText,
  agencyName: isText,
  currency: oneOf(CURRENCIES),
  fyStartMonth: oneOf(FY_START_OPTIONS),
  theme: oneOf(THEMES),
  accentColor: oneOf(ACCENTS),
  compactMode: isBool,
  autoLockMinutes: oneOf(AUTO_LOCK_OPTIONS),
};
const NOTIFICATION_FIELDS: Record<string, (v: unknown) => boolean> = {
  overdueInvoices: isBool,
  tasksPastDue: isBool,
  lowCashRunway: isBool,
};

async function save(
  auth: AuthContext,
  profilePatch: Record<string, unknown>,
  notificationPatch: Record<string, unknown>
) {
  // Defaults first (atomic, unlike upsert), then the changes
  await Promise.all([
    prisma.profile.createMany({
      data: [{ id: auth.userId }],
      skipDuplicates: true,
    }),
    prisma.notificationPreference.createMany({
      data: [{ userId: auth.userId }],
      skipDuplicates: true,
    }),
  ]);
  const [profile, notifications] = await Promise.all([
    prisma.profile.update({
      where: { id: auth.userId },
      data: profilePatch,
      omit: { id: true, createdAt: true, updatedAt: true },
    }),
    prisma.notificationPreference.update({
      where: { userId: auth.userId },
      data: notificationPatch,
      omit: { userId: true },
    }),
  ]);
  return NextResponse.json(
    { email: auth.email, ...profile, ...notifications },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET() {
  // Readable while locked: the lock screen shows who is signed in
  const auth = await authorize({ allowLocked: true });
  if (auth instanceof NextResponse) return auth;
  try {
    return await save(auth, {}, {});
  } catch (error) {
    console.error("GET /api/settings failed:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const profile: Record<string, unknown> = {};
    const notifications: Record<string, unknown> = {};
    for (const [key, raw] of Object.entries(body)) {
      const value = typeof raw === "string" ? raw.trim() : raw;
      if (Object.hasOwn(PROFILE_FIELDS, key) && PROFILE_FIELDS[key](value)) {
        profile[key] = value;
      } else if (
        Object.hasOwn(NOTIFICATION_FIELDS, key) &&
        NOTIFICATION_FIELDS[key](value)
      ) {
        notifications[key] = value;
      } else {
        return NextResponse.json(
          { error: `Invalid value for ${key.slice(0, 40)}` },
          { status: 400 }
        );
      }
    }
    const response = await save(auth, profile, notifications);
    await logAudit(auth.userId, "settings.changed", { fields: Object.keys(body) });
    return response;
  } catch (error) {
    console.error("PATCH /api/settings failed:", error);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
