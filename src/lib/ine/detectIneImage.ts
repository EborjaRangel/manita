import { PSM } from "tesseract.js";
import {
  alignIneBuffer,
  cropIneZones,
  orientationTurns,
  prepareIneInput,
} from "./alignServer";
import { extractValidClave } from "./claveElector";
import { extractValidCurp } from "./curp";
import { detectIneVersion } from "./detectIneVersion";
import { parseIneText } from "./ineParser";
import { templateFor } from "./ineTemplates";
import { recognizeIneCrops, recognizeImageWords } from "./ocrCrops";
import { classifyIneWithVision, hasVisionOcr } from "./visionIne";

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

async function ocrLooksLikeIne(image: Buffer): Promise<boolean> {
  const auto = await recognizeImageWords(image, PSM.AUTO);
  if (textLooksLikeIne(auto.text)) return true;
  const sparse = await recognizeImageWords(image, PSM.SPARSE_TEXT);
  return textLooksLikeIne(sparse.text);
}

async function detectIneWithOcr(input: Buffer): Promise<boolean> {
  const prepared = await prepareIneInput(input);
  if (await ocrLooksLikeIne(prepared)) return true;
  try {
    const turns = await orientationTurns(prepared);
    const aligned = await alignIneBuffer(prepared, turns[0] ?? 0);
    if (await ocrLooksLikeIne(aligned)) return true;
    const version = await detectIneVersion(aligned);
    const crops = await cropIneZones(aligned, templateFor(version));
    const text = await recognizeIneCrops({
      names: crops.names,
      curps: crops.curps,
      claves: crops.claves,
      secciones: [],
    });
    const parsed = parseIneText(text);
    return parsed.curp.length === 18 || parsed.claveElector.length === 18;
  } catch (error) {
    console.error("No se pudo alinear la imagen para revisar si es INE", error);
    return false;
  }
}

export async function detectIneImage(input: Buffer): Promise<boolean> {
  if (await detectIneWithOcr(input)) return true;
  if (!hasVisionOcr()) return false;
  try {
    return await classifyIneWithVision(input);
  } catch (error) {
    console.error("No se pudo clasificar la imagen de INE", error);
    return false;
  }
}
