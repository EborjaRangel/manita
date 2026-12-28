import sharp from "sharp";
import { extractValidClave } from "./claveElector";
import { extractValidCurp } from "./curp";
import type { IneFields } from "./types";
import { EMPTY_INE_FIELDS } from "./types";
import { CLAVE_ELECTOR_REGEX, CURP_REGEX, NAME_REGEX } from "./validation";
import { isFourDigitSeccion, validateSeccionToken } from "./validateSeccion";

const PROMPT = `Lee el frente de una credencial INE de México. Extrae solo estos campos.
Responde únicamente un JSON válido, sin markdown:

{"nombre":"","apellidoPaterno":"","apellidoMaterno":"","curp":"","claveElector":"","seccion":""}

Reglas:
- nombre: solo nombre(s) de pila, no apellidos.
- apellidoPaterno y apellidoMaterno van separados, como en la credencial.
- curp: 18 caracteres. No lo confundas con la clave de elector.
- claveElector: 18 caracteres de CLAVE DE ELECTOR. No es el CURP.
- seccion: 4 dígitos junto a la etiqueta SECCIÓN.
- Todo en mayúsculas. Si un dato no se ve, usa "".
- Si la imagen no es el frente de una credencial INE de México, deja todos los campos vacíos.`;

export function hasVisionOcr(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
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
  return JSON.parse(trimmed) as unknown;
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
    nombre: { type: "STRING" },
    apellidoPaterno: { type: "STRING" },
    apellidoMaterno: { type: "STRING" },
    curp: { type: "STRING" },
    claveElector: { type: "STRING" },
    seccion: { type: "STRING" },
  },
  required: ["nombre", "apellidoPaterno", "apellidoMaterno", "curp", "claveElector", "seccion"],
};

type ThinkingLevel = "MINIMAL" | "LOW" | "MEDIUM";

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

function goodEnough(fields: IneFields): boolean {
  const names = [fields.nombre, fields.apellidoPaterno, fields.apellidoMaterno].filter(
    (name) => name.length >= 2,
  ).length;
  return fields.curp.length === 18 && names >= 2;
}

function mergeFields(primary: IneFields, extra: IneFields): IneFields {
  const pick = (preferred: string, fallback: string) => (preferred.trim() ? preferred : fallback);
  return {
    nombre: pick(primary.nombre, extra.nombre),
    apellidoPaterno: pick(primary.apellidoPaterno, extra.apellidoPaterno),
    apellidoMaterno: pick(primary.apellidoMaterno, extra.apellidoMaterno),
    curp: pick(primary.curp, extra.curp),
    claveElector: pick(primary.claveElector, extra.claveElector),
    seccion: pick(primary.seccion, extra.seccion),
  };
}

function preferFields(current: IneFields | null, next: IneFields): IneFields {
  if (!current) return next;
  const primary = scoreFields(next) >= scoreFields(current) ? next : current;
  const extra = primary === next ? current : next;
  return mergeFields(primary, extra);
}

async function generateIne(
  model: string,
  thinkingLevel: ThinkingLevel,
  image: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<IneFields> {
  const ask = async (withSchema: boolean) => {
    const generationConfig: Record<string, unknown> = {
      temperature: 0,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingLevel },
    };
    if (withSchema) generationConfig.responseSchema = RESPONSE_SCHEMA;
    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: PROMPT },
                { inline_data: { mime_type: "image/jpeg", data: image } },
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
  const payload = (await response.json()) as {
    error?: { message?: string };
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `Gemini ${response.status}`);
  }
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("Gemini no devolvió texto");
  return asFields(parseJsonObject(text));
}

async function callModel(
  model: string,
  thinkingLevel: ThinkingLevel,
  image: string,
  apiKey: string,
  timeoutMs: number,
): Promise<IneFields> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const fields = await generateIne(model, thinkingLevel, image, apiKey, controller.signal);
    console.log("ChatCoyo vision", { model, thinkingLevel, ms: Date.now() - started, score: scoreFields(fields) });
    return fields;
  } finally {
    clearTimeout(timer);
  }
}

async function raceFastRead(
  image: string,
  apiKey: string,
): Promise<{ fields: IneFields | null; answered: boolean; error: string }> {
  const controllers: AbortController[] = [];
  const jobs = [
    { model: "gemini-3.8-flash", thinkingLevel: "LOW" as const },
    { model: "gemini-3.6-flash", thinkingLevel: "MINIMAL" as const },
  ].map(async (spec) => {
    const controller = new AbortController();
    controllers.push(controller);
    const timer = setTimeout(() => controller.abort(), 10_000);
    const started = Date.now();
    try {
      const fields = await generateIne(spec.model, spec.thinkingLevel, image, apiKey, controller.signal);
      console.log("ChatCoyo vision", {
        model: spec.model,
        thinkingLevel: spec.thinkingLevel,
        ms: Date.now() - started,
        score: scoreFields(fields),
      });
      return fields;
    } finally {
      clearTimeout(timer);
    }
  });

  let pending = jobs.length;
  let best: IneFields | null = null;
  let answered = false;
  let lastError = "Gemini no respondió";
  let settled = false;
  let grace: ReturnType<typeof setTimeout> | undefined;

  return new Promise((resolve) => {
    const finish = () => {
      if (settled) return;
      settled = true;
      if (grace) clearTimeout(grace);
      for (const controller of controllers) controller.abort();
      resolve({ fields: best, answered, error: lastError });
    };

    for (const job of jobs) {
      job.then((fields) => {
        if (settled) return;
        pending -= 1;
        answered = true;
        best = preferFields(best, fields);
        if (pending === 0) {
          finish();
          return;
        }
        if (best && goodEnough(best) && !grace) {
          grace = setTimeout(() => finish(), 2500);
        }
      }).catch((error: unknown) => {
        if (settled) return;
        pending -= 1;
        if (error instanceof Error && error.name !== "AbortError") lastError = error.message;
        if (pending === 0) {
          if (!best) console.log("ChatCoyo vision fast miss", lastError);
          finish();
        }
      });
    }
  });
}

async function readWithGemini(jpeg: Buffer, apiKey: string): Promise<IneFields> {
  const image = jpeg.toString("base64");
  const fast = await raceFastRead(image, apiKey);
  if (fast.fields && goodEnough(fast.fields)) return fast.fields;
  if (!fast.answered) {
    throw new Error(fast.error);
  }

  try {
    const careful = await callModel("gemini-3.8-flash", "MEDIUM", image, apiKey, 22_000);
    return fast.fields ? preferFields(fast.fields, careful) : careful;
  } catch (error) {
    if (fast.fields && scoreFields(fast.fields) > 0) return fast.fields;
    throw error instanceof Error ? error : new Error("Gemini no respondió");
  }
}

async function readWithOpenAI(jpeg: Buffer, apiKey: string): Promise<IneFields> {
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
  const payload = (await response.json()) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `OpenAI ${response.status}`);
  }
  return asFields(parseJsonObject(payload.choices?.[0]?.message?.content ?? "{}"));
}

const CLASSIFY_PROMPT = `¿Esta imagen es el frente de una credencial para votar INE de México?
Responde únicamente un JSON válido, sin markdown:
{"esIne":false}
Usa {"esIne":true} solo si se ve el frente de una INE. Si es otra foto, un documento distinto, el reverso o no se reconoce como INE, usa {"esIne":false}.`;

async function classifyWithGemini(jpeg: Buffer, apiKey: string, model: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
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
                { text: CLASSIFY_PROMPT },
                { inline_data: { mime_type: "image/jpeg", data: jpeg.toString("base64") } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      },
    );
    const payload = (await response.json()) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (!response.ok) {
      throw new Error(payload.error?.message ?? `Gemini ${response.status}`);
    }
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    const parsed = parseJsonObject(text) as { esIne?: unknown };
    return parsed.esIne === true;
  } finally {
    clearTimeout(timer);
  }
}

async function classifyWithOpenAI(jpeg: Buffer, apiKey: string): Promise<boolean> {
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
            { type: "text", text: CLASSIFY_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${jpeg.toString("base64")}` },
            },
          ],
        },
      ],
    }),
  });
  const payload = (await response.json()) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `OpenAI ${response.status}`);
  }
  const parsed = parseJsonObject(payload.choices?.[0]?.message?.content ?? "{}") as { esIne?: unknown };
  return parsed.esIne === true;
}

export async function classifyIneWithVision(input: Buffer): Promise<boolean> {
  const jpeg = await toVisionJpeg(input);
  const gemini = process.env.GEMINI_API_KEY;
  const openai = process.env.OPENAI_API_KEY;
  const errors: string[] = [];

  if (gemini) {
    for (const model of ["gemini-3.8-flash", "gemini-3.6-flash"]) {
      try {
        return await classifyWithGemini(jpeg, gemini, model);
      } catch (error) {
        const message = error instanceof Error ? error.message : `Gemini ${model} no respondió`;
        errors.push(message);
        if (/aborted|high demand|429|503|unavailable/i.test(message)) break;
      }
    }
  }

  if (openai) {
    try {
      return await classifyWithOpenAI(jpeg, openai);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "OpenAI no respondió");
    }
  }

  throw new Error(errors[0] ?? "Falta GEMINI_API_KEY o OPENAI_API_KEY");
}

export async function readIneWithVision(input: Buffer): Promise<IneFields> {
  const jpeg = await toVisionJpeg(input);
  const gemini = process.env.GEMINI_API_KEY;
  const openai = process.env.OPENAI_API_KEY;
  if (gemini) {
    try {
      return await readWithGemini(jpeg, gemini);
    } catch (error) {
      if (!openai) throw error;
      console.error("Gemini no leyó la INE, se intenta OpenAI", error);
    }
  }
  if (openai) return readWithOpenAI(jpeg, openai);
  throw new Error("Falta GEMINI_API_KEY o OPENAI_API_KEY");
}
