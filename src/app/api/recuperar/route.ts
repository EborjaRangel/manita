import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { resetSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!rateLimit(`reset:${clientIp(request)}`, 5, 60_000)) {
    return NextResponse.json({ error: "Espera un momento antes de intentar otra vez." }, { status: 429 });
  }

  try {
    const values = await resetSchema.validate(await request.json());
    const username = values.username.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      return NextResponse.json({ error: "No encontramos ese usuario." }, { status: 404 });
    }

    const passwordHash = await bcrypt.hash(values.password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, resetTokenHash: null, resetTokenExpiresAt: null },
    });
    await writeAudit({
      userId: user.id,
      action: "PASSWORD_RESET",
      entity: "user",
      entityId: user.id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo cambiar la contraseña.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
