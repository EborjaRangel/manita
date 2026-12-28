import {
  alignIneBuffer,
  cropIneZones,
  orientationTurns,
  prepareIneInput,
} from "./alignServer";
import { detectIneVersion } from "./detectIneVersion";
import { hasAnyIneData, parseIneText } from "./ineParser";
import { templateFor } from "./ineTemplates";
import { recognizeIneCrops } from "./ocrCrops";
import { readSeccionFromRegion } from "./readSeccion";
import type { IneFields } from "./types";
import { EMPTY_INE_FIELDS } from "./types";
import { blockedSeccionFromCurp, isFourDigitSeccion } from "./validateSeccion";
import { textLooksLikeIne } from "./detectIneImage";
import { hasVisionOcr, readIneWithVision } from "./visionIne";

function scoreFields(fields: IneFields): number {
  let score = 0;
  if (fields.apellidoPaterno.length >= 2) score += 2;
  if (fields.apellidoMaterno.length >= 2) score += 2;
  if (fields.nombre.length >= 2) score += 2;
  if (fields.curp.length === 18) score += 5;
  if (fields.claveElector.length === 18) score += 4;
  if (isFourDigitSeccion(fields.seccion)) score += 3;
  return score;
}

async function readByTemplate(aligned: Buffer): Promise<{ fields: IneFields; text: string }> {
  const version = await detectIneVersion(aligned);
  const template = templateFor(version);
  const crops = await cropIneZones(aligned, template);
  const text = await recognizeIneCrops({
    names: crops.names,
    curps: crops.curps,
    claves: crops.claves,
    secciones: [],
    seccionTemplate: crops.secciones[0],
  });
  const parsed = parseIneText(text);
  const blocked = blockedSeccionFromCurp(parsed.curp);

  let seccion = isFourDigitSeccion(parsed.seccion) && !blocked.has(parsed.seccion)
    ? parsed.seccion
    : "";

  if (!seccion && crops.secciones[0]) {
    seccion = (await readSeccionFromRegion(crops.secciones[0], blocked)).value;
  }

  return {
    fields: {
      ...EMPTY_INE_FIELDS,
      ...parsed,
      seccion,
    },
    text,
  };
}

async function readWithTemplate(input: Buffer): Promise<{
  fields: IneFields;
  foundData: boolean;
  isIne: boolean;
}> {
  const prepared = await prepareIneInput(input);
  const turns = await orientationTurns(prepared);
  const aligned = await alignIneBuffer(prepared, turns[0] ?? 0);
  const read = await readByTemplate(aligned);
  const fields = read.fields;
  if (!isFourDigitSeccion(fields.seccion)) fields.seccion = "";
  const foundData = hasAnyIneData(fields) || scoreFields(fields) > 0;
  return {
    fields,
    foundData,
    isIne: fields.curp.length === 18 || fields.claveElector.length === 18 || textLooksLikeIne(read.text),
  };
}

export async function readInePhoto(input: Buffer): Promise<{
  fields: IneFields;
  foundData: boolean;
  isIne: boolean;
}> {
  if (hasVisionOcr()) {
    try {
      const result = await readIneWithVision(input);
      console.log("INE vision", {
        isIne: result.isIne,
        curp: Boolean(result.fields.curp),
        clave: Boolean(result.fields.claveElector),
        names: [result.fields.apellidoPaterno, result.fields.apellidoMaterno, result.fields.nombre].filter(Boolean).length,
        seccion: Boolean(result.fields.seccion),
      });
      return {
        fields: result.fields,
        foundData: hasAnyIneData(result.fields) || scoreFields(result.fields) > 0,
        isIne: result.isIne,
      };
    } catch (error) {
      console.error("No se pudo leer la INE con visión, se usa OCR", error);
    }
  }

  return readWithTemplate(input);
}
