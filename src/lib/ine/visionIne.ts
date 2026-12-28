import sharp from "sharp";
import { extractValidClave } from "./claveElector";
import { extractValidCurp } from "./curp";
import type { IneFields } from "./types";
import { EMPTY_INE_FIELDS } from "./types";
import { CLAVE_ELECTOR_REGEX, CURP_REGEX, NAME_REGEX } from "./validation";
import { isFourDigitSeccion, validateSeccionToken } from "./validateSeccion";

const PROMPT = `Lee el frente de una credencial INE de México. Extrae solo estos campos.
Responde únicamente un JSON válido, sin markdown:

{"esIne":true,"nombre":"","apellidoPaterno":"","apellidoMaterno":"","curp":"","claveElector":"","seccion":""}

Reglas:
- esIne: true solo si la imagen es el frente de una credencial INE de México. Si es otra foto, otro documento o el reverso, usa false y deja los demás campos vacíos.
- nombre: solo nombre(s) de pila, no apellidos.
- apellidoPaterno y apellidoMaterno van separados, como en la credencial.
- curp: 18 caracteres. No lo confundas con la clave de elector.
- claveElector: 18 caracteres de CLAVE DE ELECTOR. No es el CURP.
- seccion: 4 dígitos junto a la etiqueta SECCIÓN.
- Todo en mayúsculas. Si un dato no se ve, usa "".`;

export type IneVisionRead = {
  fields: IneFields;
  isIne: boolean;
};

export function hasVisionOcr(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

export function fieldsLookLikeIne(fields: IneFields): boolean {
  if (fields.curp.length === 18 || fields.claveElector.length === 18) return true;
  const names = [fields.nombre, fields.apellidoPaterno, fields.apellidoMaterno].filter(
    (name) => name.length >= 2,
  );
  return names.length >= 2;
}

function cleanName(value: unknown): string {
  const name = String(value ?? "")
    .toUpperCase()
    .normalize("NFC")
    .replace(/[^A-ZÁÉÍÓÚÜÑ\s.'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return name.length >= 2 && NAME_REGEX.test(name) ? name : "";
}

function asFields(raw: unknown): IneFields {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const curp = extractValidCurp(String(data.curp ?? "")) || (
    CURP_REGEX.test(String(data.curp ?? "").toUpperCase().replace(/\s/g, ""))
      ? String(data.curp).toUpperCase().replace(/\s/g, "")
      : ""
  );
  const clave = extractValidClave(String(data.claveElector ?? ""), curp) || (
    CLAVE_ELECTOR_REGEX.test(String(data.claveElector ?? "").toUpperCase().replace(/\s/g, ""))
      ? String(data.claveElector).toUpperCase().replace(/\s/g, "")
      : ""
  );
  const seccion = validateSeccionToken(String(data.seccion ?? ""), true);
  return {
    ...EMPTY_INE_FIELDS,
    nombre: cleanName(data.nombre),
    apellidoPaterno: cleanName(data.apellidoPaterno),
    apellidoMaterno: cleanName(data.apellidoMaterno),
    curp,
    claveElector: clave && clave !== curp ? clave : "",
    seccion: isFourDigitSeccion(seccion) ? seccion : "",
  };
}

function parseJsonObject(text: string): unknown {
  const trimmed = text.trim().replace(/^```json\s*|```$/g, "").trim();
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    throw new Error("La lectura de la INE no devolvió datos válidos.");
  }
}

async function readJsonResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("El servicio de lectura de INE no respondió bien.");
  }
}

async function toVisionJpeg(input: Buffer): Promise<Buffer> {
  const image = sharp(input).rotate();
  const meta = await image.metadata();
  const width = meta.width ?? 0;
  const longest = Math.max(width, meta.height ?? 0);
  const resized =
    longest > 1600
      ? image.resize({ width: Math.round(width * (1600 / longest)), withoutEnlargement: true })
      : image;
  return resized.jpeg({ quality: 85 }).toBuffer();
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    esIne: { type: "BOOLEAN" },
    nombre: { type: "STRING" },
    apellidoPaterno: { type: "STRING" },
    apellidoMaterno: { type: "STRING" },
    curp: { type: "STRING" },
    claveElector: { type: "STRING" },
    seccion: { type: "STRING" },
  },
  required: ["esIne", "nombre", "apellidoPaterno", "apellidoMaterno", "curp", "claveElector", "seccion"],
};

function asVisionRead(raw: unknown): IneVisionRead {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const fields = asFields(raw);
  const isIne = data.esIne === true || fieldsLookLikeIne(fields);
  return {
    fields: isIne ? fields : { ...EMPTY_INE_FIELDS },
    isIne,
  };
}

async function readWithGemini(jpeg: Buffer, apiKey: string): Promise<IneVisionRead> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  const started = Date.now();
  try {
    const ask = async (withSchema: boolean) => {
      const generationConfig: Record<string, unknown> = {
        temperature: 0,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      };
      if (withSchema) generationConfig.responseSchema = RESPONSE_SCHEMA;
      return fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: PROMPT },
                  { inline_data: { mime_type: "image/jpeg", data: jpeg.toString("base64") } },
                ],
              },
            ],
            generationConfig,
          }),
        },
      );
    };

    let response = await ask(true);
    if (response.status === 400) response = await ask(false);
    const payload = (await readJsonResponse(response)) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (!response.ok) {
      throw new Error(payload.error?.message ?? `Gemini ${response.status}`);
    }
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    if (!text.trim()) throw new Error("Gemini no devolvió texto");
    const result = asVisionRead(parseJsonObject(text));
    console.log("INE vision", {
      model: "gemini-3.1-flash-lite",
      ms: Date.now() - started,
      isIne: result.isIne,
      curp: Boolean(result.fields.curp),
    });
    return result;
  } finally {
    clearTimeout(timer);
  }
}

async function readWithOpenAI(jpeg: Buffer, apiKey: string): Promise<IneVisionRead> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${jpeg.toString("base64")}` },
            },
          ],
        },
      ],
    }),
  });
  const payload = (await readJsonResponse(response)) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `OpenAI ${response.status}`);
  }
  return asVisionRead(parseJsonObject(payload.choices?.[0]?.message?.content ?? "{}"));
}

export async function readIneWithVision(input: Buffer): Promise<IneVisionRead> {
  const jpeg = await toVisionJpeg(input);
  const gemini = process.env.GEMINI_API_KEY;
  if (gemini) return readWithGemini(jpeg, gemini);
  const openai = process.env.OPENAI_API_KEY;
  if (openai) return readWithOpenAI(jpeg, openai);
  throw new Error("Falta GEMINI_API_KEY o OPENAI_API_KEY");
}
