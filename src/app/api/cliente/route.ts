import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { formatMxDate, toIsoDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { clientClabeSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export async function GET() {
  const session = await auth();
  if (!session?.user.clientCurp || session.user.role !== "CLIENT") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      client: {
        include: {
          referral: true,
          ineDocuments: {
            select: { id: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });
  if (!user?.client) {
    return NextResponse.json({ error: "No se encontraron tus datos." }, { status: 404 });
  }

  return NextResponse.json({
    username: user.username,
    nombre: user.client.nombre,
    apellidoPaterno: user.client.apellidoPaterno,
    apellidoMaterno: user.client.apellidoMaterno,
    curp: user.client.curp,
    birthDate: formatMxDate(toIsoDate(user.client.birthDate)),
    claveElector: user.client.claveElector,
    seccion: user.client.seccion,
    phone: user.client.phone,
    clabe: user.client.clabe,
    status: user.client.status,
    referrerName: user.client.referral?.referrerName ?? "",
    referrerPhone: user.client.referral?.referrerPhone ?? "",
    ineId: user.client.ineDocuments[0]?.id ?? null,
  });
}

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
