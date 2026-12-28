import { NextResponse } from "next/server";
import { birthDateFromCurp } from "@/lib/dates";
import { issueIneProof } from "@/lib/ine/ineProof";
import { NOT_INE_MESSAGE } from "@/lib/ine/messages";
import { readInePhoto } from "@/lib/ine/readInePhoto";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const maxDuration = 90;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"]);

export async function POST(request: Request) {
  if (!rateLimit(`ocr:${clientIp(request)}`, 8, 60_000)) {
    return NextResponse.json({ error: "Espera un momento antes de intentar otra lectura." }, { status: 429 });
  }

  try {
    const form = await request.formData();
    const file = form.get("ine");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Toma o elige una foto del frente de tu INE." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "La foto de la INE no debe pesar más de 10 MB." }, { status: 400 });
    }
    const fileType = file.type.toLowerCase();
    if (fileType && fileType !== "application/octet-stream" && !ACCEPTED_TYPES.has(fileType)) {
      return NextResponse.json({ error: "Usa una foto JPG, PNG o WEBP de la INE." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await readInePhoto(buffer);
    if (!result.isIne) {
      return NextResponse.json({ error: NOT_INE_MESSAGE }, { status: 400 });
    }
    const birthDate = result.fields.curp ? birthDateFromCurp(result.fields.curp) : null;

    return NextResponse.json({
      fields: { ...result.fields, birthDate },
      foundData: result.foundData,
      ineProof: issueIneProof(buffer),
    });
  } catch (error) {
    console.error("No se pudo leer la INE", error);
    return NextResponse.json(
      { error: "No se pudo leer la INE. Revisa los datos o prueba con otra imagen." },
      { status: 500 },
    );
  }
}
