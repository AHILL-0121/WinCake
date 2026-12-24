import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

function secret(): string {
  const s = process.env.HASH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") throw new Error("HASH_SECRET is required");
    return "dev-only-secret";
  }
  if (process.env.NODE_ENV === "production" && (s.length < 32 || s.startsWith("change-me"))) {
    throw new Error("HASH_SECRET must be a random string of at least 32 characters, not the .env.example placeholder");
  }
  return s;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Keyed hash. Used for owner tokens, device ids and IPs. Only hashes are stored. */
export function hash(value: string, purpose: string): string {
  return createHmac("sha256", secret()).update(`${purpose}:${value}`).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const SLUG_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export function randomSlug(len = 8): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  return out;
}
