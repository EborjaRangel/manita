import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { birthDateFromCurp, isAdultBirthDate, parseIsoDate } from "@/lib/dates";
import { detectIneImage } from "@/lib/ine/detectIneImage";
import { verifyIneProof } from "@/lib/ine/ineProof";
import { NOT_INE_MESSAGE } from "@/lib/ine/messages";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registroSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export const maxDuration = 90;

export async function POST(request: Request) {
  if (!rateLimit(`registro:${clientIp(request)}`, 6, 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera un momento." }, { status: 429 });
  }

  try {
    const form = await request.formData();
    const payload = {
      username: String(form.get("username") ?? "").trim().toLowerCase(),
      password: String(form.get("password") ?? ""),
      confirmPassword: String(form.get("confirmPassword") ?? ""),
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
      clabe: String(form.get("clabe") ?? "").replace(/\D/g, ""),
    };
    await registroSchema.validate(payload);

    const fromCurp = birthDateFromCurp(payload.curp);
    if (!fromCurp || fromCurp !== payload.birthDate) {
      return NextResponse.json({ error: "La fecha de nacimiento debe coincidir con el CURP." }, { status: 400 });
    }
    if (!isAdultBirthDate(fromCurp)) {
      return NextResponse.json({ error: "Debes ser mayor de edad para registrarte." }, { status: 400 });
    }

    const [existingCurp, existingUser, existingPhone] = await Promise.all([
      prisma.client.findUnique({ where: { curp: payload.curp } }),
      prisma.user.findUnique({ where: { username: payload.username } }),
      prisma.client.findUnique({ where: { phone: payload.phone } }),
    ]);
    if (existingCurp) {
      return NextResponse.json({ error: "Ese CURP ya está registrado." }, { status: 409 });
    }
    if (existingUser) {
      return NextResponse.json({ error: "Ese usuario ya existe." }, { status: 409 });
    }
    if (existingPhone) {
      return NextResponse.json({ error: "Ese teléfono ya está registrado." }, { status: 409 });
    }

    const file = form.get("ine");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Sube la foto del frente de tu INE." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const proof = String(form.get("ineProof") ?? "");
    const alreadyRead = verifyIneProof(bytes, proof);
    if (!alreadyRead) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const checked = await Promise.race([
          detectIneImage(bytes),
          new Promise<boolean>((_, reject) => {
            timer = setTimeout(() => reject(new Error("INE_CHECK_TIMEOUT")), 20_000);
          }),
        ]);
        if (!checked) {
          return NextResponse.json({ error: NOT_INE_MESSAGE }, { status: 400 });
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    const fullName = `${payload.nombre} ${payload.apellidoPaterno} ${payload.apellidoMaterno}`.replace(/\s+/g, " ").trim();
    const passwordHash = await bcrypt.hash(payload.password, 12);

    const user = await prisma.$transaction(async (tx) => {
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
          clabe: payload.clabe,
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
      return tx.user.create({
        data: {
          username: payload.username,
          email: `${payload.username}@usuarios.manita`,
          name: fullName,
          passwordHash,
          role: "CLIENT",
          clientCurp: payload.curp,
        },
      });
    });

    await writeAudit({
      userId: user.id,
      action: "CLIENT_REGISTER",
      entity: "client",
      entityId: payload.curp,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("No se pudo guardar el registro", error);
    if (error instanceof Error && error.message === "INE_CHECK_TIMEOUT") {
      return NextResponse.json(
        { error: "No se pudo revisar la foto de la INE. Súbela de nuevo." },
        { status: 400 },
      );
    }
    const yupMessage =
      error && typeof error === "object" && "name" in error && error.name === "ValidationError" && error instanceof Error
        ? error.message
        : null;
    return NextResponse.json(
      { error: yupMessage ?? "No se pudo guardar el registro." },
      { status: 400 },
    );
  }
}
