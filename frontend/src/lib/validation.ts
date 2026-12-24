import { z } from "zod";
import { LIMITS, STYLES } from "./config";
import { isValidTimeZone } from "./time";

/** Strip control characters and collapse whitespace. Output is always rendered as plain text. */
export function cleanText(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const text = (max: number) =>
  z.string().transform(cleanText).pipe(z.string().min(1).max(max));

export const createCakeSchema = z.object({
  nickname: text(LIMITS.nicknameMax),
  style: z.enum(STYLES).default("cherry"),
  timezone: z.string().max(64).refine(isValidTimeZone, "Unknown time zone"),
  ref: z.string().regex(/^[a-z0-9]{6,12}$/).optional(),
});

export const createFlagSchema = z.object({
  winText: text(LIMITS.winTextMax),
  senderName: z
    .string()
    .transform(cleanText)
    .pipe(z.string().max(LIMITS.senderMax))
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const patchFlagSchema = z.object({
  action: z.enum(["pin", "unpin", "remove", "report"]),
});

export const recoverSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]{6,12}$/),
  token: z.string().min(20).max(100),
});
