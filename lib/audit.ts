import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getDeviceName } from "@/lib/device-info";

export type AuditAction =
  | "auth.login.passkey"
  | "auth.login.magic_link"
  | "auth.login.failed"
  | "auth.logout"
  | "auth.session.locked"
  | "auth.session.unlocked"
  | "auth.passkey.registered"
  | "auth.passkey.removed"
  | "auth.totp.enabled"
  | "auth.totp.disabled"
  | "auth.totp.verified"
  | "auth.totp.failed"
  | "auth.backup_code.used"
  | "vault.accessed"
  | "vault.credential.viewed"
  | "vault.credential.created"
  | "vault.credential.updated"
  | "vault.credential.deleted"
  | "settings.changed"
  | "data.exported"
  | "data.deleted"
  | "sessions.revoked"
  | "device.remembered"
  | "admin.pin.failed"
  | "admin.claimed"
  | "admin.transferred"
  | "admin.device.removed"
  | "admin.device.forgotten"
  | "portal.created"
  | "portal.updated"
  | "portal.token.regenerated"
  | "portal.code.regenerated"
  | "portal.login.changed"
  | "portal.login.reset"
  | "portal.deleted"
  | "portal.payment.verified"
  | "portal.payment.rejected"
  | "payment.reminder.sent"
  | "payment_info.updated";

export async function requestMeta() {
  const h = await headers();
  return {
    ipAddress: (h.get("x-forwarded-for") ?? "").split(",")[0].trim(),
    deviceName: getDeviceName(h.get("user-agent") ?? ""),
  };
}

/** Never throws: a logging failure must not break the action being logged. */
export async function logAudit(
  userId: string,
  action: AuditAction,
  details: Record<string, string | number | boolean | string[]> = {}
): Promise<void> {
  try {
    const { ipAddress, deviceName } = await requestMeta();
    await prisma.auditLog.create({
      data: { userId, action, details, ipAddress, deviceInfo: deviceName },
    });
  } catch (error) {
    console.error(`Audit log write failed for ${action}:`, error);
  }
}
