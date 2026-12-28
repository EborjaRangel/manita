import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { birthDateFromCurp, isAdultBirthDate, parseIsoDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registroSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Inicia sesión para registrarte." }, { status: 401 });
  }
  if (!rateLimit(`registro:${clientIp(request)}`, 6, 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
  }

  try {
    const form = await request.formData();
    const payload = {
      nombre: String(form.get("nombre") ?? ""),
      apellidoPaterno: String(form.get("apellidoPaterno") ?? ""),
      apellidoMaterno: String(form.get("apellidoMaterno") ?? ""),
      curp: String(form.get("curp") ?? "").toUpperCase(),
      birthDate: String(form.get("birthDate") ?? ""),
      claveElector: String(form.get("claveElector") ?? "").toUpperCase(),
      seccion: String(form.get("seccion") ?? ""),
      phone: String(form.get("phone") ?? ""),
      referrerName: String(form.get("referrerName") ?? ""),
      referrerPhone: String(form.get("referrerPhone") ?? ""),
    };
    await registroSchema.validate(payload);

    const fromCurp = birthDateFromCurp(payload.curp);
    if (!fromCurp || fromCurp !== payload.birthDate) {
      return NextResponse.json({ error: "La fecha de nacimiento debe coincidir con el CURP." }, { status: 400 });
    }
    if (!isAdultBirthDate(fromCurp)) {
      return NextResponse.json({ error: "Debes ser mayor de edad para registrarte." }, { status: 400 });
    }

    const existing = await prisma.client.findUnique({ where: { curp: payload.curp } });
    if (existing) {
      return NextResponse.json({ error: "Ese CURP ya está registrado." }, { status: 409 });
    }

    const file = form.get("ine");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Sube la foto del frente de tu INE." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fullName = `${payload.nombre} ${payload.apellidoPaterno} ${payload.apellidoMaterno}`.replace(/\s+/g, " ").trim();

    await prisma.$transaction(async (tx) => {
      await tx.client.create({
        data: {
          curp: payload.curp,
          nombre: payload.nombre,
          apellidoPaterno: payload.apellidoPaterno,
          apellidoMaterno: payload.apellidoMaterno,
          fullName,
          birthDate: parseIsoDate(fromCurp),
          claveElector: payload.claveElector,
          seccion: payload.seccion,
          phone: payload.phone,
          status: "PENDIENTE",
        },
      });
      await tx.referral.create({
        data: {
          clientCurp: payload.curp,
          referrerName: payload.referrerName,
          referrerPhone: payload.referrerPhone,
        },
      });
      await tx.ineDocument.create({
        data: {
          clientCurp: payload.curp,
          mimeType: file.type || "image/jpeg",
          bytes,
        },
      });
      await tx.user.update({
        where: { id: session.user.id },
        data: { clientCurp: payload.curp, name: fullName },
      });
    });

    await writeAudit({
      userId: session.user.id,
      action: "CLIENT_REGISTER",
      entity: "client",
      entityId: payload.curp,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo guardar el registro.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
