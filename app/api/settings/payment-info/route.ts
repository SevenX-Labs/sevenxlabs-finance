import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { authorize } from "@/lib/auth/guard";
import { cleanText, LIMITS, type PaymentDetails } from "@/lib/portal";
import { fail, readBody, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

const omit = { userId: true, updatedAt: true } as const;
const EMPTY: PaymentDetails = {
  upiId: "",
  qrImageUrl: "",
  bankName: "",
  accountHolder: "",
  accountNumber: "",
  ifscCode: "",
  additionalNote: "",
};

export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const where = { userId: auth.userId };
    return reply((await prisma.paymentInfo.findUnique({ where, omit })) ?? EMPTY);
  } catch (error) {
    console.error("GET /api/settings/payment-info failed:", error);
    return fail(500, "Failed to load payment details.");
  }
}

export async function POST(request: Request) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await readBody(request);
    const data: PaymentDetails = {
      upiId: cleanText(body.upiId, 100),
      qrImageUrl: cleanText(body.qrImageUrl, 500),
      bankName: cleanText(body.bankName, 100),
      accountHolder: cleanText(body.accountHolder, 100),
      accountNumber: cleanText(body.accountNumber, 40).replace(/[\s-]/g, ""),
      ifscCode: cleanText(body.ifscCode, 15).toUpperCase(),
      additionalNote: cleanText(body.additionalNote, LIMITS.welcome),
    };
    if (data.upiId && !/^[\w.-]{2,}@[a-z][\w.-]+$/i.test(data.upiId)) {
      return fail(400, "That UPI ID does not look right. Example: name@bank");
    }
    if (data.qrImageUrl && !/^https:\/\/[^\s"'<>]+$/.test(data.qrImageUrl)) {
      return fail(400, "The QR image link must start with https://");
    }
    if (data.accountNumber && !/^\d{6,20}$/.test(data.accountNumber)) {
      return fail(400, "Account number must be 6–20 digits.");
    }
    if (data.ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(data.ifscCode)) {
      return fail(400, "IFSC code must look like HDFC0001234.");
    }
    if (Boolean(data.accountNumber) !== Boolean(data.ifscCode)) {
      return fail(400, "Enter both the account number and the IFSC code.");
    }
    const saved = await prisma.paymentInfo.upsert({
      where: { userId: auth.userId },
      create: { userId: auth.userId, ...data },
      update: data,
      omit,
    });
    // Fields only: the audit log must not become a copy of the bank details
    await logAudit(auth.userId, "payment_info.updated", {
      fields: Object.keys(data).filter((k) => data[k as keyof PaymentDetails]),
    });
    return reply(saved);
  } catch (error) {
    console.error("POST /api/settings/payment-info failed:", error);
    return fail(500, "Failed to save payment details.");
  }
}
