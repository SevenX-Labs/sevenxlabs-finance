import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

config({ path: ".env" });

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL or DATABASE_URL is required to seed the database.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const SEED_INVOICES = [
  {
    invoiceNumber: "SXL-INV-001",
    issuedAt: new Date("2026-07-30T12:00:00Z"),
    paidAt: new Date("2026-07-30T12:00:00Z"),
    client: "YF Advisor",
    description: "Admin Panel Payment",
    amount: 10000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-002",
    issuedAt: new Date("2026-08-05T12:00:00Z"),
    paidAt: new Date("2026-08-05T12:00:00Z"),
    client: "KickAt",
    description: "KickAt Month - 1",
    amount: 6200,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-003",
    issuedAt: new Date("2026-08-13T12:00:00Z"),
    paidAt: new Date("2026-08-13T12:00:00Z"),
    client: "Masako Enterprises",
    description: "Femmeflo Payment",
    amount: 16000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-004",
    issuedAt: new Date("2026-09-01T12:00:00Z"),
    paidAt: new Date("2026-09-01T12:00:00Z"),
    client: "KickAt",
    description: "Kickat Month-2",
    amount: 3000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-005",
    issuedAt: new Date("2026-09-20T12:00:00Z"),
    paidAt: null,
    client: "PuretyFarm",
    description: "Purety Farm Month-1",
    amount: 2000,
    status: "Unpaid" as const,
  },
  {
    invoiceNumber: "SXL-INV-006",
    issuedAt: new Date("2026-10-01T12:00:00Z"),
    paidAt: new Date("2026-10-01T12:00:00Z"),
    client: "KickAt",
    description: "Kickat Month-3",
    amount: 3000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-007",
    issuedAt: new Date("2026-10-20T12:00:00Z"),
    paidAt: null,
    client: "PuretyFarm",
    description: "Purety Farm Month-2",
    amount: 2000,
    status: "Unpaid" as const,
  },
  {
    invoiceNumber: "SXL-INV-008",
    issuedAt: new Date("2026-10-26T12:00:00Z"),
    paidAt: new Date("2026-10-26T12:00:00Z"),
    client: "Masako Enterprises",
    description: "Femmeflo Inventory Management Month 1",
    amount: 9000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-009",
    issuedAt: new Date("2026-10-28T12:00:00Z"),
    paidAt: new Date("2026-10-28T12:00:00Z"),
    client: "KickAt",
    description: "Kickat Product Adding on Admin Panel",
    amount: 6000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-010",
    issuedAt: new Date("2026-11-01T12:00:00Z"),
    paidAt: new Date("2026-11-01T12:00:00Z"),
    client: "KickAt",
    description: "Kickat Month-4",
    amount: 3000,
    status: "Paid" as const,
  },
  {
    invoiceNumber: "SXL-INV-011",
    issuedAt: new Date("2026-11-20T12:00:00Z"),
    paidAt: null,
    client: "PuretyFarm",
    description: "Purety Farm Month - 3",
    amount: 2000,
    status: "Unpaid" as const,
  },
  {
    invoiceNumber: "SXL-INV-012",
    issuedAt: new Date("2026-12-01T12:00:00Z"),
    paidAt: null,
    client: "KickAt",
    description: "Kickat Month-5",
    amount: 3000,
    status: "Unpaid" as const,
  },
  {
    invoiceNumber: "SXL-INV-013",
    issuedAt: new Date("2026-12-20T12:00:00Z"),
    paidAt: null,
    client: "PuretyFarm",
    description: "Purety Farm Month - 4",
    amount: 2000,
    status: "Unpaid" as const,
  },
];

const SEED_EXPENSES = [
  { spentAt: new Date("2026-08-06T12:00:00Z"), item: "Debit Card", category: "Bank Charges", type: "business" as const, amount: 500, notes: "Confirm what 500 was for" },
  { spentAt: new Date("2026-08-09T12:00:00Z"), item: "Saniya Logo Design", category: "Freelancer", type: "business" as const, amount: 600, notes: "Logo design charge" },
  { spentAt: new Date("2026-08-13T12:00:00Z"), item: "New Motorola Mobile", category: "Equipment", type: "assets" as const, amount: 27000, notes: "Business phone/device — confirm" },
  { spentAt: new Date("2026-08-16T12:00:00Z"), item: "Clothes & Shopping", category: "Personal", type: "personal" as const, amount: 1500, notes: "Personal spending" },
  { spentAt: new Date("2026-08-16T12:00:00Z"), item: "New Glass & Cover", category: "Personal", type: "personal" as const, amount: 750, notes: "Personal spending" },
  { spentAt: new Date("2026-08-16T12:00:00Z"), item: "SevenX Labs Gumasta", category: "Legal & Compliance", type: "business" as const, amount: 500, notes: "Business registration/compliance" },
  { spentAt: new Date("2026-08-21T12:00:00Z"), item: "Fast2SMS OTP Pack", category: "Software / SMS", type: "business" as const, amount: 120, notes: "OTP/SMS service" },
  { spentAt: new Date("2026-08-26T12:00:00Z"), item: "Books & TA", category: "Travel", type: "business" as const, amount: 750, notes: "Business-related if used for work" },
  { spentAt: new Date("2026-08-26T12:00:00Z"), item: "WomenBag", category: "Personal", type: "personal" as const, amount: 280, notes: "Clearly marked personal" },
  { spentAt: new Date("2026-08-27T12:00:00Z"), item: "700+ business lesson book", category: "Personal", type: "personal" as const, amount: 200, notes: "Clearly marked personal" },
  { spentAt: new Date("2026-09-01T12:00:00Z"), item: "Rakshabandhan Gifts", category: "Personal", type: "personal" as const, amount: 1190, notes: "Personal spending" },
  { spentAt: new Date("2026-09-03T12:00:00Z"), item: "Trip & Travelling Allowance", category: "Personal", type: "personal" as const, amount: 240, notes: "Personal spending" },
  { spentAt: new Date("2026-09-09T12:00:00Z"), item: "Food", category: "Personal", type: "personal" as const, amount: 640, notes: "Food expenses on 02, 06, 07 & 09 Sep" },
  { spentAt: new Date("2026-09-13T12:00:00Z"), item: "Lord Ganesha & medicine", category: "Personal", type: "personal" as const, amount: 70, notes: "Ganpati's home visit and medicine for health" },
  { spentAt: new Date("2026-09-14T12:00:00Z"), item: "Website Domain", category: "Domain", type: "business" as const, amount: 650, notes: "SevenX Labs domain purchase" },
  { spentAt: new Date("2026-09-18T12:00:00Z"), item: "Footwear", category: "Personal", type: "personal" as const, amount: 410, notes: "Personal spending for footwear" },
  { spentAt: new Date("2026-09-18T12:00:00Z"), item: "Food + Birthday Contribution", category: "Cake", type: "personal" as const, amount: 200, notes: "Food and friend's birthday contribution" },
  { spentAt: new Date("2026-10-01T12:00:00Z"), item: "Birthday Gift & payable credit card", category: "Personal", type: "personal" as const, amount: 2600, notes: "September month credit card and payable" },
  { spentAt: new Date("2026-10-28T12:00:00Z"), item: "shopping", category: "Personal", type: "personal" as const, amount: 1000, notes: "Personal Expense for Clothes" },
  { spentAt: new Date("2026-11-09T12:00:00Z"), item: "Recharge", category: "Recharge", type: "business" as const, amount: 3800, notes: "Mobile recharge for one year" },
  { spentAt: new Date("2026-11-11T12:00:00Z"), item: "shopping", category: "Personal", type: "personal" as const, amount: 1000, notes: "Personal Expense for Father's Birthday gift" },
  { spentAt: new Date("2026-11-21T12:00:00Z"), item: "Ganpati Festival", category: "Ganpati festival", type: "business" as const, amount: 6200, notes: "Business expense for ganpati upcoming Jan fest" },
  { spentAt: new Date("2026-11-28T12:00:00Z"), item: "Ganpati Festival", category: "Personal", type: "personal" as const, amount: 2000, notes: "Birthday Celebration for myself" },
  { spentAt: new Date("2026-12-15T12:00:00Z"), item: "Birthday Celebration", category: "Personal", type: "personal" as const, amount: 1000, notes: "Birthday Celebration for Father" },
  { spentAt: new Date("2026-12-19T12:00:00Z"), item: "Claude Subscription", category: "AI Pro", type: "business" as const, amount: 2000, notes: "Claude Code Pro Subscription for work" },
];

async function main() {
  console.log("Seeding SevenX Finance data from Excel...");

  for (const inv of SEED_INVOICES) {
    await prisma.invoice.upsert({
      where: { invoiceNumber: inv.invoiceNumber },
      update: inv,
      create: inv,
    });
  }

  // Replace seed expenses idempotently so exact Excel totals match
  await prisma.expense.deleteMany({});
  await prisma.expense.createMany({ data: SEED_EXPENSES });

  const invCount = await prisma.invoice.count();
  const expCount = await prisma.expense.count();
  const invSum = await prisma.invoice.aggregate({ _sum: { amount: true } });
  const expSum = await prisma.expense.aggregate({ _sum: { amount: true } });

  console.log(`Seeded ${invCount} invoices (Total: ₹${invSum._sum.amount})`);
  console.log(`Seeded ${expCount} expenses (Total: ₹${expSum._sum.amount})`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
