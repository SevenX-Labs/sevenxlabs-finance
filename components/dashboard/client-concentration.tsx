import type { ClientShare } from "@/types/finance";
import { formatPercent } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface ClientConcentrationProps {
  clients: ClientShare[];
}

const BW_SHADES = ["#09090B", "#52525B", "#A1A1AA", "#D4D4D8"];

export function ClientConcentration({ clients }: ClientConcentrationProps) {
  return (
    <Card className="flex flex-col justify-between p-5">
      <div>
        <CardHeader title="Client Concentration" subtitle="Revenue by client" />

        {/* Stacked horizontal bar */}
        <div className="mt-5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
          {clients.map((client, i) => (
            <div
              key={client.id}
              title={`${client.name}: ${formatPercent(client.percentage)}`}
              style={{
                width: `${client.percentage}%`,
                backgroundColor: BW_SHADES[i % BW_SHADES.length],
              }}
              className="h-full transition-opacity hover:opacity-85"
            />
          ))}
        </div>

        {/* Client list */}
        <ul className="mt-5 space-y-3">
          {clients.map((client, i) => (
            <li
              key={client.id}
              className="flex items-center justify-between text-[12px]"
            >
              <span className="flex items-center gap-2.5 text-[#52525B]">
                <span
                  className="h-2 w-2 rounded-[2px]"
                  style={{ backgroundColor: BW_SHADES[i % BW_SHADES.length] }}
                />
                {client.name}
              </span>
              <span className="font-mono text-[12px] font-medium text-[#09090B] tabular-nums">
                {formatPercent(client.percentage)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
