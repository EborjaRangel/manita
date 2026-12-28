import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  const body = (await request.json()) as {
    curp?: string;
    action?: "approve" | "reject" | "known";
    notes?: string;
  };
  if (!body.curp || !body.action) {
    return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  }

  if (body.action === "reject") {
    await prisma.client.update({ where: { curp: body.curp }, data: { status: "RECHAZADO" } });
  } else {
    await prisma.client.update({
      where: { curp: body.curp },
      data: { status: "APROBADO", knownDirectly: body.action === "known" },
    });
    await prisma.referral.updateMany({
      where: { clientCurp: body.curp },
      data: { verifiedAt: new Date(), verifiedById: session.user.id, notes: body.notes },
    });
  }

  await writeAudit({
    userId: session.user.id,
    action: `CLIENT_${body.action.toUpperCase()}`,
    entity: "client",
    entityId: body.curp,
  });
  return NextResponse.json({ ok: true });
}
