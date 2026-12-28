import { createHash, createHmac, timingSafeEqual } from "crypto";

const PROOF_TTL_MS = 30 * 60 * 1000;

function proofSecret(): string {
  return process.env.AUTH_SECRET ?? "";
}

function imageDigest(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function sign(digest: string, expiresAt: number): string {
  return createHmac("sha256", proofSecret()).update(`${digest}.${expiresAt}`).digest("hex");
}

export function issueIneProof(bytes: Buffer, now = Date.now()): string {
  if (!proofSecret()) return "";
  const expiresAt = now + PROOF_TTL_MS;
  return `${expiresAt}.${sign(imageDigest(bytes), expiresAt)}`;
}

export function verifyIneProof(bytes: Buffer, proof: string, now = Date.now()): boolean {
  if (!proofSecret() || !proof) return false;
  const separator = proof.indexOf(".");
  if (separator <= 0) return false;
  const expiresAt = Number(proof.slice(0, separator));
  const signature = proof.slice(separator + 1);
  if (!Number.isFinite(expiresAt) || expiresAt < now || !/^[a-f0-9]{64}$/.test(signature)) {
    return false;
  }
  const expected = sign(imageDigest(bytes), expiresAt);
  const left = Buffer.from(signature, "hex");
  const right = Buffer.from(expected, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
