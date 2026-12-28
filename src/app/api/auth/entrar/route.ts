import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createTabToken } from "@/lib/tab-token";

export async function POST(request: Request) {
  if (!rateLimit(`login:${clientIp(request)}`, 8, 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
  }

  const body = (await request.json()) as { username?: string; password?: string };
  const username = String(body.username ?? "")
    .trim()
    .toLowerCase();
  const password = String(body.password ?? "");
  if (!username || !password) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { username },
    include: { client: { select: { status: true } } },
  });
  if (!user?.passwordHash) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }

  return NextResponse.json({
    token: createTabToken(user.id),
    role: user.role === "ADMIN" ? "ADMIN" : "CLIENT",
    clientStatus: user.client?.status ?? null,
  });
}
