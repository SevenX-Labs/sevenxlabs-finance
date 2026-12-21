import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Load .env.local first (matches Next.js), falling back to .env
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Prisma CLI migrations use DIRECT_URL (Supabase session pooler on port 5432)
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
