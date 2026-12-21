"use client";

import { useState } from "react";
import type { ClientShare } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface ClientConcentrationProps {
  clients: ClientShare[];
}

const CLIENT_COLORS = ["#09090B", "#3B82F6", "#8B5CF6", "#10B981"];

export function ClientConcentration({ clients }: ClientConcentrationProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const totalRevenue = clients.reduce((sum, c) => sum + c.revenue, 0);
  const avgPerClient = clients.length > 0 ? totalRevenue / clients.length : 0;

  return (
    <Card hover className="flex flex-col justify-between p-6">
      <div>
        <CardHeader
          title="Top Clients"
          subtitle={`${clients.length} clients · ${formatINR(avgPerClient)} avg · ${formatINR(totalRevenue)} total`}
        />

        {/* Stacked horizontal bar */}
        <div className="mt-5 flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-zinc-100 p-0.5">
          {clients.map((client, i) => {
            const color = CLIENT_COLORS[i % CLIENT_COLORS.length];
            const isDimmed = hoveredId !== null && hoveredId !== client.id;
            return (
              <div
                key={client.id}
                onMouseEnter={() => setHoveredId(client.id)}
                onMouseLeave={() => setHoveredId(null)}
                title={`${client.name}: ${formatPercent(client.percentage)} (${formatINR(client.revenue)})`}
                style={{
                  width: `${client.percentage}%`,
                  backgroundColor: color,
                }}
                className={`h-full cursor-pointer rounded-full transition-all duration-200 ${
                  isDimmed ? "opacity-30" : "opacity-100"
                }`}
              />
            );
          })}
        </div>

        {/* Client list */}
        <ul className="mt-5 space-y-2">
          {clients.map((client, i) => {
            const color = CLIENT_COLORS[i % CLIENT_COLORS.length];
            const isHovered = hoveredId === client.id;
            const isDimmed = hoveredId !== null && !isHovered;
            return (
              <li
                key={client.id}
                onMouseEnter={() => setHoveredId(client.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] transition-all duration-150 ${
                  isHovered ? "bg-zinc-100/90" : "hover:bg-zinc-50"
                } ${isDimmed ? "opacity-45" : "opacity-100"}`}
              >
                <span className="flex items-center gap-2.5 font-medium text-zinc-800">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  {client.name}
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[12.5px] text-zinc-500 tabular-nums">
                    {formatINR(client.revenue)}
                  </span>
                  <span className="min-w-[46px] text-right font-mono text-[13.5px] font-bold text-zinc-950 tabular-nums">
                    {formatPercent(client.percentage)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}
