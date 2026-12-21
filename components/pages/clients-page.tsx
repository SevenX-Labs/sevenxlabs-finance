"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Search,
  Users,
} from "lucide-react";
import type { Invoice } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface ClientsPageProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
}

interface ClientSummary {
  name: string;
  totalBilled: number;
  totalReceived: number;
  totalPending: number;
  overdueAmount: number;
  invoiceCount: number;
  sharePct: number;
  avgInvoice: number;
  status: "Healthy" | "Pending" | "Overdue";
  invoices: Invoice[];
}

type ClientFilter = "all" | "healthy" | "due";

const AVATAR_STYLES = [
  "bg-zinc-950 text-white",
  "bg-blue-600 text-white",
  "bg-violet-600 text-white",
  "bg-emerald-600 text-white",
  "bg-amber-500 text-white",
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getAvatarStyle(name: string): string {
  const hash = name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_STYLES[hash % AVATAR_STYLES.length];
}

const STATUS_STYLES: Record<ClientSummary["status"], string> = {
  Healthy: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  Pending: "border-amber-200/80 bg-amber-50 text-amber-700",
  Overdue: "border-rose-200/80 bg-rose-50 text-rose-700",
};

export function ClientsPage({ invoices, onMarkPaid }: ClientsPageProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("all");
  const [expandedClient, setExpandedClient] = useState<string | null>(null);
  const [copiedClient, setCopiedClient] = useState<string | null>(null);
  const [avgStayMonths, setAvgStayMonths] = useState<number>(12);

  const totalRevenue = useMemo(
    () => invoices.reduce((sum, i) => sum + i.amount, 0),
    [invoices]
  );

  const clients = useMemo<ClientSummary[]>(() => {
    const map = new Map<string, Invoice[]>();
    for (const inv of invoices) {
      const list = map.get(inv.client) ?? [];
      list.push(inv);
      map.set(inv.client, list);
    }

    return Array.from(map.entries())
      .map(([name, invs]) => {
        const totalBilled = invs.reduce((s, i) => s + i.amount, 0);
        const totalReceived = invs
          .filter((i) => i.status === "Paid")
          .reduce((s, i) => s + i.amount, 0);
        const totalPending = totalBilled - totalReceived;
        const overdueAmount = invs
          .filter((i) => i.status === "Unpaid" && i.daysOutstanding >= 30)
          .reduce((s, i) => s + i.amount, 0);
        const sharePct =
          totalRevenue > 0 ? (totalBilled / totalRevenue) * 100 : 0;

        const status: ClientSummary["status"] =
          overdueAmount > 0
            ? "Overdue"
            : totalPending > 0
              ? "Pending"
              : "Healthy";

        return {
          name,
          totalBilled,
          totalReceived,
          totalPending,
          overdueAmount,
          invoiceCount: invs.length,
          sharePct,
          avgInvoice: totalBilled / invs.length,
          status,
          invoices: invs,
        };
      })
      .sort((a, b) => b.totalBilled - a.totalBilled);
  }, [invoices, totalRevenue]);

  const topClient = clients[0];
  const avgClientValue =
    clients.length > 0 ? totalRevenue / clients.length : 0;
  const avgMonthlyPerClient = avgClientValue / 6;
  const clientLtv = avgMonthlyPerClient * avgStayMonths;
  const dueClientsCount = clients.filter((c) => c.totalPending > 0).length;

  const filtered = clients.filter((c) => {
    if (filter === "healthy" && c.status !== "Healthy") return false;
    if (filter === "due" && c.status === "Healthy") return false;
    if (search.trim()) {
      return c.name.toLowerCase().includes(search.trim().toLowerCase());
    }
    return true;
  });

  const handleCopyReminder = (client: ClientSummary) => {
    const unpaid = client.invoices.filter((i) => i.status === "Unpaid");
    const list = unpaid
      .map((i) => `${i.invoiceNumber} — ${formatINR(i.amount)}`)
      .join("\n");
    const text = `Hi ${client.name},\n\nFriendly reminder for ${unpaid.length} pending invoice(s) totalling ${formatINR(client.totalPending)}:\n\n${list}\n\nThank you!\n— SevenX Labs`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedClient(client.name);
    setTimeout(() => setCopiedClient(null), 1600);
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 pb-1 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
            Clients
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            Track client value, lifetime value (LTV), and payment reliability
          </p>
        </div>

        {/* Avg Stay Assumption for LTV */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-zinc-500">
            Avg client stay (LTV):
          </span>
          <div className="inline-flex items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
            {[6, 12, 18, 24].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setAvgStayMonths(m)}
                className={`rounded-full px-3 py-1 font-mono text-[12px] font-medium transition-all ${
                  avgStayMonths === m
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 px-4 py-3 text-[13px] text-blue-900">
        <span className="font-semibold">Why track Clients?</span> A healthy
        startup avoids relying too heavily on one client. Monitor each
        account&apos;s revenue share, average invoice size, and payment status
        here.
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Card hover className="px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-zinc-950" />
            <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              ACTIVE CLIENTS
            </span>
          </div>
          <div className="mt-2.5 font-mono text-[22px] font-bold leading-none text-zinc-950 tabular-nums sm:text-[26px]">
            {clients.length}
          </div>
          <div className="mt-1.5 text-[12.5px] text-zinc-500">
            {invoices.length} total invoices
          </div>
        </Card>

        <Card hover className="px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              TOP CLIENT
            </span>
          </div>
          <div className="mt-2.5 truncate font-mono text-[18px] font-bold leading-none text-zinc-950 sm:text-[22px]">
            {topClient ? topClient.name.split(" ")[0] : "—"}
          </div>
          <div className="mt-1.5 text-[12.5px] text-zinc-500">
            {topClient
              ? `${formatPercent(topClient.sharePct)} of total income`
              : "No data yet"}
          </div>
        </Card>

        <Card hover className="px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              AVG REV / CLIENT
            </span>
          </div>
          <div className="mt-2.5 font-mono text-[22px] font-bold leading-none text-zinc-950 tabular-nums sm:text-[26px]">
            {formatINR(avgClientValue)}
          </div>
          <div className="mt-1.5 text-[12.5px] text-zinc-500">
            {formatINR(avgMonthlyPerClient)}/mo per client
          </div>
        </Card>

        <Card hover className="px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-violet-500" />
            <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              CLIENT LTV ({avgStayMonths}M)
            </span>
          </div>
          <div className="mt-2.5 font-mono text-[22px] font-bold leading-none text-zinc-950 tabular-nums sm:text-[26px]">
            {formatINR(clientLtv)}
          </div>
          <div className="mt-1.5 text-[12.5px] text-zinc-500">
            Expected per client
          </div>
        </Card>

        <Card hover className="px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              PAYMENT DUE
            </span>
          </div>
          <div className="mt-2.5 font-mono text-[22px] font-bold leading-none text-zinc-950 tabular-nums sm:text-[26px]">
            {dueClientsCount}
          </div>
          <div className="mt-1.5 text-[12.5px] text-zinc-500">
            Client{dueClientsCount === 1 ? "" : "s"} with pending invoices
          </div>
        </Card>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client..."
            className="w-full rounded-full border border-zinc-200 bg-white py-2.5 pr-4 pl-10 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
          />
        </div>

        <div className="inline-flex w-fit items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
          {(
            [
              { id: "all", label: `All (${clients.length})` },
              {
                id: "healthy",
                label: `Paid Up (${clients.length - dueClientsCount})`,
              },
              { id: "due", label: `Payment Due (${dueClientsCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all ${
                filter === tab.id
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Client Cards */}
      <div className="space-y-3.5">
        {filtered.map((client) => {
          const isExpanded = expandedClient === client.name;
          return (
            <Card key={client.name} className="overflow-hidden">
              <div className="p-5 sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left: Identity */}
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-mono text-[13px] font-bold ${getAvatarStyle(client.name)}`}
                    >
                      {getInitials(client.name)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-bold text-zinc-950">
                          {client.name}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[client.status]}`}
                        >
                          {client.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-zinc-500">
                        {client.invoiceCount} invoice
                        {client.invoiceCount === 1 ? "" : "s"} · Avg{" "}
                        {formatINR(client.avgInvoice)} ·{" "}
                        {formatPercent(client.sharePct)} share · Est.{" "}
                        {avgStayMonths}m LTV:{" "}
                        <span className="font-semibold text-violet-700">
                          {formatINR((client.totalBilled / 6) * avgStayMonths)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Middle: Numbers */}
                  <div className="grid grid-cols-3 gap-4 border-t border-zinc-100 pt-3 lg:border-t-0 lg:pt-0">
                    <div>
                      <div className="font-mono text-[10.5px] font-semibold text-zinc-400">
                        TOTAL
                      </div>
                      <div className="mt-0.5 font-mono text-[15px] font-bold text-zinc-950 tabular-nums">
                        {formatINR(client.totalBilled)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10.5px] font-semibold text-emerald-600">
                        RECEIVED
                      </div>
                      <div className="mt-0.5 font-mono text-[15px] font-bold text-emerald-700 tabular-nums">
                        {formatINR(client.totalReceived)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10.5px] font-semibold text-amber-600">
                        PENDING
                      </div>
                      <div className="mt-0.5 font-mono text-[15px] font-bold text-zinc-950 tabular-nums">
                        {formatINR(client.totalPending)}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {client.totalPending > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCopyReminder(client)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
                      >
                        {copiedClient === client.name ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5" />
                        )}
                        {copiedClient === client.name
                          ? "Copied!"
                          : "Copy Reminder"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedClient(isExpanded ? null : client.name)
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-zinc-800"
                    >
                      <span>{isExpanded ? "Hide" : "Invoices"}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Revenue share bar */}
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-zinc-900 transition-all duration-500"
                    style={{ width: `${Math.max(client.sharePct, 4)}%` }}
                  />
                </div>
              </div>

              {/* Expanded Invoice History */}
              {isExpanded && (
                <div className="border-t border-zinc-100 bg-zinc-50/70 px-4 py-4 sm:px-6">
                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[520px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-zinc-200/80 font-mono text-[10.5px] font-semibold tracking-[0.06em] text-zinc-500">
                          <th className="py-2 pr-4">INVOICE</th>
                          <th className="py-2 pr-4">DATE</th>
                          <th className="py-2 pr-4">WORK DONE</th>
                          <th className="py-2 pr-4 text-right">AMOUNT</th>
                          <th className="py-2 pr-4 text-center">STATUS</th>
                          <th className="py-2 text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/60 text-[13px]">
                        {client.invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="py-3 pr-4 font-mono text-[12px] text-zinc-600">
                              {inv.invoiceNumber}
                            </td>
                            <td className="py-3 pr-4 text-zinc-500">
                              {inv.date}
                            </td>
                            <td className="py-3 pr-4 text-zinc-700">
                              {inv.description}
                            </td>
                            <td className="py-3 pr-4 text-right font-mono font-semibold text-zinc-950 tabular-nums">
                              {formatINR(inv.amount)}
                            </td>
                            <td className="py-3 pr-4 text-center">
                              <StatusBadge status={inv.status} />
                            </td>
                            <td className="py-3 text-right">
                              {inv.status === "Unpaid" ? (
                                <button
                                  type="button"
                                  onClick={() => onMarkPaid(inv.id)}
                                  className="rounded-lg bg-zinc-950 px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-emerald-600"
                                >
                                  Mark Paid
                                </button>
                              ) : (
                                <span className="text-[12px] text-zinc-400">
                                  Paid
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile card view */}
                  <div className="space-y-2.5 md:hidden">
                    {client.invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="rounded-xl border border-zinc-200/80 bg-white p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-[12px] font-medium text-zinc-600">
                              {inv.invoiceNumber}
                            </div>
                            <div className="mt-0.5 text-[12px] text-zinc-500">
                              {inv.date} · {inv.description}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="font-mono text-[14px] font-bold text-zinc-950 tabular-nums">
                              {formatINR(inv.amount)}
                            </div>
                            <div className="mt-1">
                              <StatusBadge status={inv.status} />
                            </div>
                          </div>
                        </div>
                        {inv.status === "Unpaid" && (
                          <div className="mt-2.5 border-t border-zinc-100 pt-2.5">
                            <button
                              type="button"
                              onClick={() => onMarkPaid(inv.id)}
                              className="w-full rounded-lg bg-zinc-950 py-2 text-center text-[12px] font-semibold text-white active:bg-zinc-800"
                            >
                              Mark Paid
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          );
        })}

        {filtered.length === 0 && (
          <Card className="p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-zinc-300" />
            <p className="mt-2 text-[14px] text-zinc-500">
              No clients match your search.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
