import { ApiError, json, route } from "@/lib/api";
import { RETENTION_DAYS } from "@/lib/config";
import { safeEqual } from "@/lib/crypto";
import { repo } from "@/lib/db";
import { aiCheck } from "@/lib/moderation";

/** Daily job: delete content 60 days after reveal, and AI-check flags that were let through while the AI was down. */
export const GET = route(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) throw new ApiError(403, "FORBIDDEN", "Not allowed.");

  const db = repo();
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const deleted = await db.deleteCakesRevealedBefore(cutoff);

  let confirmed = 0;
  let hidden = 0;
  for (const f of await db.listUnchecked(50)) {
    const r = await aiCheck(f.winText);
    if (r === "ok") {
      // Passed the AI: now fully checked. A flag held earlier for lack of a verdict becomes visible.
      await db.updateFlag(f.id, { status: "visible", holdReason: null });
      confirmed++;
    } else if (r === "flag") {
      await db.updateFlag(f.id, { status: "held", holdReason: "ai", pinned: false });
      hidden++;
    }
  }
  return json({ deletedCakes: deleted, confirmed, hidden });
});
