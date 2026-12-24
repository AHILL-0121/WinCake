import type { Cake } from "./db/types";

/**
 * The ONLY place that decides whether flag text may leave the server.
 * Every route that returns flag text (flags list, share card) must call this.
 */
export function canReadFlags(cake: Cake, isOwner: boolean, now: Date = new Date()): boolean {
  return isOwner && now.getTime() >= cake.revealAt.getTime();
}

export function isClosed(cake: Cake, now: Date = new Date()): boolean {
  return now.getTime() >= cake.revealAt.getTime();
}
