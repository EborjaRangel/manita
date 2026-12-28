import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { prisma } from "@/lib/prisma";
import { clientClabeSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.clientCurp || session.user.role !== "CLIENT") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const body = (await request.json()) as { clabe?: string };
    const values = await clientClabeSchema.validate({
      clabe: String(body.clabe ?? "").replace(/\D/g, ""),
    });
    await prisma.client.update({
      where: { curp: session.user.clientCurp },
      data: { clabe: values.clabe },
    });
    await writeAudit({
      userId: session.user.id,
      action: "CLIENT_CLABE",
      entity: "client",
      entityId: session.user.clientCurp,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo guardar la CLABE";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
