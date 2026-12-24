import { DEVICE_COOKIE, isOwnerOf, json, loadCake, readCookie, requireSameOrigin, route, ownerCookieName } from "@/lib/api";
import { LIMITS } from "@/lib/config";
import { isClosed } from "@/lib/access";
import { hash } from "@/lib/crypto";
import { repo } from "@/lib/db";
import { counter } from "@/lib/ratelimit";

type Ctx = { params: Promise<{ slug: string }> };

/** Public data only: nickname, style, reveal time and a flag COUNT. Never flag text. */
export const GET = route(async (req: Request, { params }: Ctx) => {
  const { slug } = await params;
  const cake = await loadCake(slug);
  const counts = await repo().countFlags(cake.id);
  const owner = isOwnerOf(req, cake);
  const now = new Date();

  const device = readCookie(req, DEVICE_COOKIE);
  let flagsLeft: number = LIMITS.perDevicePerCake;
  if (device) {
    const used = await counter().peek(`d:${cake.id}:${hash(device, "device")}`);
    flagsLeft = Math.max(0, LIMITS.perDevicePerCake - used);
  }

  return json({
    slug: cake.slug,
    nickname: cake.nickname,
    style: cake.style,
    revealAt: cake.revealAt.toISOString(),
    serverNow: now.toISOString(),
    closed: isClosed(cake, now),
    flagCount: counts.visible + counts.held,
    isOwner: owner,
    flagsLeft,
    ...(owner ? { heldCount: counts.held, pinnedCount: await repo().countPinned(cake.id) } : {}),
  });
});

export const DELETE = route(async (req: Request, { params }: Ctx) => {
  requireSameOrigin(req, true);
  const { slug } = await params;
  const cake = await loadCake(slug);
  if (!isOwnerOf(req, cake)) {
    return json({ error: { code: "FORBIDDEN", message: "Only the cake's owner can do that." } }, { status: 403 });
  }
  await repo().deleteCake(cake.id);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return json(
    { ok: true },
    { headers: { "Set-Cookie": `${ownerCookieName(slug)}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}` } },
  );
});
