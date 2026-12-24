import { DEFAULT_TZ } from "./config";

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function partsIn(tz: string, utcMs: number) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(utcMs))) {
    if (p.type !== "literal") o[p.type] = Number(p.value);
  }
  return o;
}

function offsetMs(tz: string, utcMs: number): number {
  const p = partsIn(tz, utcMs);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** The UTC instant at which the wall clock in `tz` reads 1 Jan `year` 00:00:00. */
export function newYearInstant(tz: string, year: number): Date {
  const guess = Date.UTC(year, 0, 1);
  let t = guess - offsetMs(tz, guess);
  const off2 = offsetMs(tz, t);
  t = guess - off2;
  return new Date(t);
}

/**
 * Reveal time: the next 1 January 00:00 in the creator's time zone.
 * Always computed on the server, never from the device clock.
 */
export function revealAtFor(tz: string, now: Date = new Date()): Date {
  const zone = isValidTimeZone(tz) ? tz : DEFAULT_TZ;
  const year = partsIn(zone, now.getTime()).year;
  return newYearInstant(zone, year + 1);
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "0s";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec}s`;
}
