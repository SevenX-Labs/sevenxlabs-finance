import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";

config({ path: ".env" });

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL or DATABASE_URL is required.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const STARTER_COLLECTIONS = [
  {
    name: "SevenX Labs",
    description: "Internal agency tasks, team meetings, and tools",
    color: "#09090B",
    kind: "internal" as const,
  },
  {
    name: "KickAt",
    description: "Monthly retainer (1st of month), app & admin panel work",
    color: "#3B82F6",
    kind: "client" as const,
  },
  {
    name: "PuretyFarm",
    description: "Monthly retainer (20th of month), web & store work",
    color: "#10B981",
    kind: "client" as const,
  },
  {
    name: "Masako Enterprises",
    description: "Femmeflo inventory management & client updates",
    color: "#8B5CF6",
    kind: "client" as const,
  },
  {
    name: "YF Advisor",
    description: "Admin panel & advisory deliverables",
    color: "#F59E0B",
    kind: "client" as const,
  },
];

async function main() {
  for (const col of STARTER_COLLECTIONS) {
    await prisma.collection.upsert({
      where: { name: col.name },
      update: {},
      create: col,
    });
  }
  const count = await prisma.collection.count();
  console.log(`Workspace collections ready: ${count}`);
}

main()
  .catch((err) => {
    console.error("Workspace seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
