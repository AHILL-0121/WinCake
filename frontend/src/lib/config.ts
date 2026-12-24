export const LIMITS = {
  winTextMax: 120,
  nicknameMax: 30,
  senderMax: 30,
  perDevicePerCake: 3,
  perIpPerCake: 15, // looser than the device limit: colleges share IPs
  perCake: 60,
  maxPinned: 3,
  createPerIpPerHour: 10,
  recoverPerIpPerHour: 10,
} as const;

export const LAYER_THRESHOLDS = [3, 8, 15] as const;
export const RETENTION_DAYS = 60;
export const STYLES = ["cherry", "pistachio", "cocoa", "vanilla"] as const;
export type CakeStyle = (typeof STYLES)[number];
export const DEFAULT_TZ = "Asia/Kolkata";

export type FlagStatus = "visible" | "held" | "removed" | "reported";
export type HoldReason = "blocklist" | "ai" | "unchecked";

/** Layers on the cake: one base layer plus one for each threshold passed. */
export function layersFor(count: number): number {
  return 1 + LAYER_THRESHOLDS.filter((t) => count >= t).length;
}

export function nextThreshold(count: number): number | null {
  return LAYER_THRESHOLDS.find((t) => count < t) ?? null;
}

export type MascotMood = "sleepy" | "curious" | "happy" | "overjoyed";

export function moodFor(count: number, revealed: boolean): MascotMood {
  if (revealed || count >= 15) return "overjoyed";
  if (count >= 3) return "happy";
  if (count >= 1) return "curious";
  return "sleepy";
}
