import { ApiError, isOwnerOf, json, parseBody, requireSameOrigin, route } from "@/lib/api";
import { canReadFlags } from "@/lib/access";
import { LIMITS } from "@/lib/config";
import { repo } from "@/lib/db";
import { patchFlagSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  requireSameOrigin(req, true);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, "NOT_FOUND", "We couldn't find that flag.");
  const { action } = patchFlagSchema.parse(await parseBody(req));

  const db = repo();
  const flag = await db.getFlag(id);
  const cake = flag ? await db.getCakeById(flag.cakeId) : null;
  if (!flag || !cake) throw new ApiError(404, "NOT_FOUND", "We couldn't find that flag.");
  if (!canReadFlags(cake, isOwnerOf(req, cake))) {
    throw new ApiError(403, "FORBIDDEN", "Only the owner can do that, and only after the reveal.");
  }
  if (flag.status !== "visible") throw new ApiError(409, "CONFLICT", "That flag is already hidden.");

  if (action === "pin") {
    if (flag.pinned) return json({ ok: true });
    if ((await db.countPinned(cake.id)) >= LIMITS.maxPinned) {
      throw new ApiError(409, "TOP_THREE_FULL", "Your top three is full. Unpick one first.");
    }
    await db.updateFlag(id, { pinned: true });
  } else if (action === "unpin") {
    await db.updateFlag(id, { pinned: false });
  } else if (action === "remove") {
    await db.updateFlag(id, { status: "removed", pinned: false });
  } else {
    // Report hides it at once. It stays stored until the retention job for review.
    await db.updateFlag(id, { status: "reported", pinned: false });
  }
  return json({ ok: true });
});
