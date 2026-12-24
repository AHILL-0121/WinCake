import { and, asc, count, eq, inArray, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { cakes, flags } from "./schema";
import type { Cake, Flag, NewCake, NewFlag, Repo } from "./types";

type FlagRow = typeof flags.$inferSelect;
const toFlag = (r: FlagRow): Flag => ({
  ...r,
  status: r.status as Flag["status"],
  holdReason: r.holdReason as Flag["holdReason"],
});

export class NeonRepo implements Repo {
  private db;
  constructor(url: string) {
    this.db = drizzle(neon(url));
  }

  async createCake(c: NewCake): Promise<Cake> {
    const [row] = await this.db.insert(cakes).values(c).returning();
    return row;
  }
  async getCakeBySlug(slug: string) {
    const [row] = await this.db.select().from(cakes).where(eq(cakes.slug, slug)).limit(1);
    return row ?? null;
  }
  async getCakeById(id: string) {
    const [row] = await this.db.select().from(cakes).where(eq(cakes.id, id)).limit(1);
    return row ?? null;
  }
  async setOwnerTokenHash(cakeId: string, hash: string) {
    await this.db.update(cakes).set({ ownerTokenHash: hash }).where(eq(cakes.id, cakeId));
  }
  async setRevealAt(cakeId: string, at: Date) {
    await this.db.update(cakes).set({ revealAt: at }).where(eq(cakes.id, cakeId));
  }
  async deleteCake(cakeId: string) {
    await this.db.delete(cakes).where(eq(cakes.id, cakeId)); // flags cascade
  }
  async countFlags(cakeId: string) {
    const rows = await this.db
      .select({ status: flags.status, n: count() })
      .from(flags)
      .where(eq(flags.cakeId, cakeId))
      .groupBy(flags.status);
    let visible = 0;
    let held = 0;
    let total = 0;
    for (const r of rows) {
      total += r.n;
      if (r.status === "visible") visible = r.n;
      if (r.status === "held") held = r.n;
    }
    return { visible, held, total };
  }
  async createFlag(f: NewFlag) {
    const [row] = await this.db.insert(flags).values(f).returning();
    return toFlag(row);
  }
  async getFlag(id: string) {
    const [row] = await this.db.select().from(flags).where(eq(flags.id, id)).limit(1);
    return row ? toFlag(row) : null;
  }
  async listVisibleFlags(cakeId: string) {
    const rows = await this.db
      .select()
      .from(flags)
      .where(and(eq(flags.cakeId, cakeId), eq(flags.status, "visible")))
      .orderBy(asc(flags.createdAt));
    return rows.map(toFlag);
  }
  async updateFlag(id: string, patch: Partial<Pick<Flag, "status" | "pinned" | "holdReason">>) {
    await this.db.update(flags).set(patch).where(eq(flags.id, id));
  }
  async countPinned(cakeId: string) {
    const [r] = await this.db
      .select({ n: count() })
      .from(flags)
      .where(and(eq(flags.cakeId, cakeId), eq(flags.pinned, true), eq(flags.status, "visible")));
    return r?.n ?? 0;
  }
  async listUnchecked(limit: number) {
    const rows = await this.db
      .select()
      .from(flags)
      .where(and(eq(flags.holdReason, "unchecked"), inArray(flags.status, ["visible", "held"])))
      .limit(limit);
    return rows.map(toFlag);
  }
  async deleteCakesRevealedBefore(cutoff: Date) {
    const rows = await this.db.delete(cakes).where(lt(cakes.revealAt, cutoff)).returning({ id: cakes.id });
    return rows.length;
  }
}
