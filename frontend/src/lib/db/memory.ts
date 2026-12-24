import { randomUUID } from "node:crypto";
import type { Cake, Flag, NewCake, NewFlag, Repo } from "./types";

/** In-memory store for local development and tests. Not for production. */
export class MemoryRepo implements Repo {
  cakes = new Map<string, Cake>();
  flags = new Map<string, Flag>();

  async createCake(c: NewCake) {
    const cake: Cake = { ...c, id: randomUUID(), createdAt: new Date() };
    this.cakes.set(cake.id, cake);
    return { ...cake };
  }
  async getCakeBySlug(slug: string) {
    for (const c of this.cakes.values()) if (c.slug === slug) return { ...c };
    return null;
  }
  async getCakeById(id: string) {
    const c = this.cakes.get(id);
    return c ? { ...c } : null;
  }
  async setOwnerTokenHash(cakeId: string, hash: string) {
    const c = this.cakes.get(cakeId);
    if (c) c.ownerTokenHash = hash;
  }
  async setRevealAt(cakeId: string, at: Date) {
    const c = this.cakes.get(cakeId);
    if (c) c.revealAt = at;
  }
  async deleteCake(cakeId: string) {
    this.cakes.delete(cakeId);
    for (const [id, f] of this.flags) if (f.cakeId === cakeId) this.flags.delete(id);
  }
  async countFlags(cakeId: string) {
    let visible = 0;
    let held = 0;
    let total = 0;
    for (const f of this.flags.values()) {
      if (f.cakeId !== cakeId) continue;
      total++;
      if (f.status === "visible") visible++;
      if (f.status === "held") held++;
    }
    return { visible, held, total };
  }
  async createFlag(f: NewFlag) {
    const flag: Flag = { ...f, id: randomUUID(), pinned: false, createdAt: new Date() };
    this.flags.set(flag.id, flag);
    return { ...flag };
  }
  async getFlag(id: string) {
    const f = this.flags.get(id);
    return f ? { ...f } : null;
  }
  async listVisibleFlags(cakeId: string) {
    return [...this.flags.values()]
      .filter((f) => f.cakeId === cakeId && f.status === "visible")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((f) => ({ ...f }));
  }
  async updateFlag(id: string, patch: Partial<Pick<Flag, "status" | "pinned" | "holdReason">>) {
    const f = this.flags.get(id);
    if (f) Object.assign(f, patch);
  }
  async countPinned(cakeId: string) {
    let n = 0;
    for (const f of this.flags.values()) if (f.cakeId === cakeId && f.pinned && f.status === "visible") n++;
    return n;
  }
  async listUnchecked(limit: number) {
    return [...this.flags.values()]
      .filter((f) => f.holdReason === "unchecked" && (f.status === "visible" || f.status === "held"))
      .slice(0, limit)
      .map((f) => ({ ...f }));
  }
  async deleteCakesRevealedBefore(cutoff: Date) {
    let n = 0;
    for (const c of [...this.cakes.values()]) {
      if (c.revealAt < cutoff) {
        await this.deleteCake(c.id);
        n++;
      }
    }
    return n;
  }
}
