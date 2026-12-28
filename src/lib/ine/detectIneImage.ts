import { PSM } from "tesseract.js";
import { prepareIneInput } from "./alignServer";
import { extractValidClave } from "./claveElector";
import { extractValidCurp } from "./curp";
import { recognizeImageWords } from "./ocrCrops";
import { hasVisionOcr, readIneWithVision } from "./visionIne";

function fold(text: string): string {
  return text
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function textLooksLikeIne(text: string): boolean {
  const folded = fold(text);
  if (extractValidCurp(folded) || extractValidClave(folded)) return true;
  const markers = [
    "INSTITUTO NACIONAL ELECTORAL",
    "INSTITUTO NACIONAL",
    "CREDENCIAL PARA VOTAR",
    "CLAVE DE ELECTOR",
    "REGISTRO FEDERAL DE ELECTORES",
    "REGISTRO FEDERAL",
  ];
  if (markers.some((marker) => folded.includes(marker))) return true;
  const hints = ["CREDENCIAL", "ELECTORAL", "CURP", "DOMICILIO", "SECCION", "VIGENCIA"];
  return hints.filter((hint) => folded.includes(hint)).length >= 3;
}

async function detectIneWithOcr(input: Buffer): Promise<boolean> {
  const prepared = await prepareIneInput(input);
  const read = await recognizeImageWords(prepared, PSM.AUTO);
  return textLooksLikeIne(read.text);
}

export async function detectIneImage(input: Buffer): Promise<boolean> {
  if (hasVisionOcr()) {
    try {
      return (await readIneWithVision(input)).isIne;
    } catch (error) {
      console.error("No se pudo revisar si la imagen es INE", error);
    }
  }
  return detectIneWithOcr(input);
}
