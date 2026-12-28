import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function normalizeDatabaseUrl(url: string) {
  if (!url) return url;
  if (!/rlwy\.net|sslmode=require/i.test(url)) return url;
  const next = new URL(url);
  next.searchParams.set("uselibpqcompat", "true");
  next.searchParams.set("sslmode", "require");
  return next.toString();
}

function createPrismaClient() {
  const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL ?? "");
  const needsSsl = /rlwy\.net|sslmode=require/i.test(connectionString);
  const pool = new Pool({
    connectionString,
    max: process.env.NODE_ENV === "production" ? 5 : 10,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    options: "-c timezone=UTC",
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
