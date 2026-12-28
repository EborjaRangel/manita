import bcrypt from "bcryptjs";
import { config } from "dotenv";

config({ path: ".env.local" });
config();
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL ?? "";
const needsSsl = /rlwy\.net|sslmode=require/i.test(connectionString);
const pool = new Pool({
  connectionString,
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@manita.local").toLowerCase();
  const adminUsername = (process.env.ADMIN_USERNAME ?? "admin").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "Manita2026";
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN", name: "Administrador Manita", username: adminUsername, passwordHash },
    create: {
      email: adminEmail,
      username: adminUsername,
      passwordHash,
      name: "Administrador Manita",
      role: "ADMIN",
    },
  });

  const existing = await prisma.bankAccount.count();
  if (existing === 0) {
    await prisma.bankAccount.createMany({
      data: [
        {
          kind: "DISPERSION",
          alias: "Salida préstamos",
          bankName: "BBVA",
          holder: "Manita",
          clabe: "012180001234567890",
        },
        {
          kind: "COBRO",
          alias: "Cobro clientes",
          bankName: "BBVA",
          holder: "Manita",
          clabe: "012180009876543210",
        },
      ],
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
    await pool.end();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    await pool.end();
    process.exit(1);
  });
