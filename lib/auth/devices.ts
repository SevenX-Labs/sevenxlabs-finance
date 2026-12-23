import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { requestMeta } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { DEVICE_COOKIE, parseDeviceId } from "./device-cookie";

const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

const MAX_PIN_ATTEMPTS = 5;
const PIN_WINDOW_MS = 15 * 60_000;

async function readDeviceId(): Promise<string | null> {
  return parseDeviceId((await cookies()).get(DEVICE_COOKIE)?.value);
}

/** Records this browser and returns its row id, or null without a cookie. */
export async function registerDevice(
  userId: string,
  userEmail: string
): Promise<string | null> {
  const deviceId = await readDeviceId();
  if (!deviceId) return null;
  const { ipAddress, deviceName } = await requestMeta();
  // Atomic, unlike upsert. See authorize().
  await prisma.trustedDevice.createMany({
    data: [{ deviceId, userId, userEmail }],
    skipDuplicates: true,
  });
  // "Remember me" was granted to a person, so it ends when someone else signs in
  await prisma.trustedDevice.updateMany({
    where: { deviceId, userId: { not: userId } },
    data: { rememberUntil: null },
  });
  const device = await prisma.trustedDevice.update({
    where: { deviceId },
    data: { userId, userEmail, deviceName, ipAddress, lastActiveAt: new Date() },
    select: { id: true },
  });
  return device.id;
}

/** The session must belong to the admin device and come from that browser. */
export async function isAdminDevice(id: string | null): Promise<boolean> {
  if (!id) return false;
  const device = await prisma.trustedDevice.findUnique({ where: { id } });
  return (
    device?.isAdmin === true && device.deviceId === (await readDeviceId())
  );
}

export async function rememberDevice(id: string): Promise<Date> {
  const rememberUntil = new Date(Date.now() + REMEMBER_MS);
  await prisma.trustedDevice.update({ where: { id }, data: { rememberUntil } });
  return rememberUntil;
}

export async function isRemembered(id: string | null): Promise<boolean> {
  if (!id) return false;
  const device = await prisma.trustedDevice.findUnique({ where: { id } });
  return Boolean(device?.rememberUntil && device.rememberUntil > new Date());
}

export type PinResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * Six digits are guessable, so attempts are limited. Each one is stored as a
 * failure before it is checked: parallel guesses then count each other, and if
 * it can't be stored the guess is refused.
 */
export async function verifyAdminPin(
  userId: string,
  pin: string
): Promise<PinResult> {
  const expected = process.env.ADMIN_PIN ?? "";
  if (!/^\d{6}$/.test(expected)) {
    return { ok: false, status: 503, error: "ADMIN_PIN is not set on the server." };
  }
  if (!/^\d{6}$/.test(pin)) {
    return { ok: false, status: 400, error: "Enter the 6-digit PIN." };
  }

  const { ipAddress, deviceName } = await requestMeta();
  const attempt = await prisma.auditLog.create({
    data: {
      userId,
      action: "admin.pin.failed",
      ipAddress,
      deviceInfo: deviceName,
    },
  });
  const attempts = await prisma.auditLog.count({
    where: {
      userId,
      action: "admin.pin.failed",
      createdAt: { gt: new Date(Date.now() - PIN_WINDOW_MS) },
    },
  });
  if (attempts > MAX_PIN_ATTEMPTS) {
    return {
      ok: false,
      status: 429,
      error: "Too many wrong PINs. Try again in 15 minutes.",
    };
  }
  if (!crypto.timingSafeEqual(Buffer.from(pin), Buffer.from(expected))) {
    return { ok: false, status: 400, error: "Incorrect PIN." };
  }
  await prisma.auditLog.delete({ where: { id: attempt.id } });
  return { ok: true };
}

const isUniqueViolation = (error: unknown) =>
  (error as { code?: string } | null)?.code === "P2002";

/**
 * Makes a device the admin device if there is none. FORCE_ADMIN_RESET=true
 * takes the role from the current one, for when that device is lost.
 */
export async function claimAdmin(id: string): Promise<boolean> {
  const force = process.env.FORCE_ADMIN_RESET === "true";
  try {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.trustedDevice.findUnique({
        where: { isAdmin: true },
      });
      if (current?.id === id) return true;
      if (current && !force) return false;
      if (current) {
        await tx.trustedDevice.update({
          where: { id: current.id },
          data: { isAdmin: null },
        });
      }
      await tx.trustedDevice.update({ where: { id }, data: { isAdmin: true } });
      return true;
    });
  } catch (error) {
    // Another device claimed it at the same moment
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

/** False if the caller lost the role meanwhile or the target is gone. */
export async function transferAdmin(from: string, to: string): Promise<boolean> {
  if (from === to) return false;
  try {
    await prisma.$transaction(async (tx) => {
      const released = await tx.trustedDevice.updateMany({
        where: { id: from, isAdmin: true },
        data: { isAdmin: null },
      });
      const granted = await tx.trustedDevice.updateMany({
        where: { id: to },
        data: { isAdmin: true },
      });
      // Throwing rolls both back, so there is never no admin
      if (released.count !== 1 || granted.count !== 1) throw new TransferFailed();
    });
    return true;
  } catch (error) {
    if (error instanceof TransferFailed || isUniqueViolation(error)) return false;
    throw error;
  }
}
class TransferFailed extends Error {}
