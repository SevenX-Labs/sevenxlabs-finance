import { NextRequest, NextResponse } from "next/server";
import { strToU8, zipSync } from "fflate";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

const INVOICE_COLUMNS = [
  "invoiceNumber", "client", "description", "amount", "status",
  "issuedAt", "dueAt", "paidAt",
];
const EXPENSE_COLUMNS = ["spentAt", "item", "category", "type", "amount", "notes"];
const CLIENT_COLUMNS = ["client", "invoices", "billed", "paid", "outstanding"];

const loadInvoices = () => prisma.invoice.findMany({ orderBy: { issuedAt: "desc" } });
const loadExpenses = () => prisma.expense.findMany({ orderBy: { spentAt: "desc" } });

function summarizeClients(invoices: Awaited<ReturnType<typeof loadInvoices>>) {
  const map = new Map<
    string,
    { client: string; invoices: number; billed: number; paid: number; outstanding: number }
  >();
  for (const inv of invoices) {
    const row = map.get(inv.client) ?? {
      client: inv.client, invoices: 0, billed: 0, paid: 0, outstanding: 0,
    };
    row.invoices += 1;
    row.billed += inv.amount;
    row[inv.status === "Paid" ? "paid" : "outstanding"] += inv.amount;
    map.set(inv.client, row);
  }
  return [...map.values()].sort((a, b) => b.billed - a.billed);
}

export async function GET(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const type = request.nextUrl.searchParams.get("type") ?? "all";
    const stamp = new Date().toISOString().slice(0, 10);
    let body: BodyInit;
    let filename = `sevenx-${type}-${stamp}.csv`;
    let contentType = "text/csv; charset=utf-8";

    if (type === "invoices") {
      body = toCsv(INVOICE_COLUMNS, await loadInvoices());
    } else if (type === "expenses") {
      body = toCsv(EXPENSE_COLUMNS, await loadExpenses());
    } else if (type === "clients") {
      body = toCsv(CLIENT_COLUMNS, summarizeClients(await loadInvoices()));
    } else if (type === "all") {
      const [invoices, expenses, collections] = await Promise.all([
        loadInvoices(),
        loadExpenses(),
        // Vault entries are left out: a ZIP in Downloads is not a safe place
        prisma.collection.findMany({
          include: { tasks: true, notes: true, links: true },
          orderBy: { name: "asc" },
        }),
      ]);
      const pretty = (value: unknown) => strToU8(JSON.stringify(value, null, 2));
      const zip = zipSync({
        "invoices.csv": strToU8(toCsv(INVOICE_COLUMNS, invoices)),
        "invoices.json": pretty(invoices),
        "expenses.csv": strToU8(toCsv(EXPENSE_COLUMNS, expenses)),
        "expenses.json": pretty(expenses),
        "clients.csv": strToU8(toCsv(CLIENT_COLUMNS, summarizeClients(invoices))),
        "workspace.json": pretty(collections),
      });
      body = new Blob([zip as Uint8Array<ArrayBuffer>]);
      filename = `sevenx-finance-export-${stamp}.zip`;
      contentType = "application/zip";
    } else {
      return NextResponse.json({ error: "Unknown export type" }, { status: 400 });
    }

    await logAudit(auth.userId, "data.exported", { type });
    return new NextResponse(body, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/export failed:", error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
