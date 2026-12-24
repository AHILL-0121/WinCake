import type { FlagStatus, HoldReason } from "../config";

export type Cake = {
  id: string;
  slug: string;
  nickname: string;
  style: string;
  ownerTokenHash: string;
  recoveryTokenHash: string;
  timezone: string;
  revealAt: Date;
  referredBy: string | null;
  createdAt: Date;
};

export type Flag = {
  id: string;
  cakeId: string;
  winText: string;
  senderName: string | null;
  status: FlagStatus;
  holdReason: HoldReason | null;
  pinned: boolean;
  senderHash: string;
  createdAt: Date;
};

export type NewCake = Omit<Cake, "id" | "createdAt">;
export type NewFlag = Pick<Flag, "cakeId" | "winText" | "senderName" | "status" | "holdReason" | "senderHash">;

export interface Repo {
  createCake(c: NewCake): Promise<Cake>;
  getCakeBySlug(slug: string): Promise<Cake | null>;
  getCakeById(id: string): Promise<Cake | null>;
  setOwnerTokenHash(cakeId: string, hash: string): Promise<void>;
  /** Development only: lets the owner jump to the reveal while testing. */
  setRevealAt(cakeId: string, at: Date): Promise<void>;
  deleteCake(cakeId: string): Promise<void>;
  /** visible + held flags. Never exposes text. */
  countFlags(cakeId: string): Promise<{ visible: number; held: number; total: number }>;
  createFlag(f: NewFlag): Promise<Flag>;
  getFlag(id: string): Promise<Flag | null>;
  listVisibleFlags(cakeId: string): Promise<Flag[]>;
  updateFlag(id: string, patch: Partial<Pick<Flag, "status" | "pinned" | "holdReason">>): Promise<void>;
  countPinned(cakeId: string): Promise<number>;
  /** Flags published or held without an AI verdict (hold_reason = unchecked). */
  listUnchecked(limit: number): Promise<Flag[]>;
  /** Deletes cakes (and their flags) whose reveal_at is before `cutoff`. Returns how many. */
  deleteCakesRevealedBefore(cutoff: Date): Promise<number>;
}
