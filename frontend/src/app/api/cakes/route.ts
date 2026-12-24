import { ApiError, clientIp, cookieString, errorResponse, json, ownerCookieName, parseBody, requireSameOrigin, route } from "@/lib/api";
import { LIMITS } from "@/lib/config";
import { hash, randomSlug, randomToken } from "@/lib/crypto";
import { repo } from "@/lib/db";
import { counter } from "@/lib/ratelimit";
import { revealAtFor } from "@/lib/time";
import { createCakeSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  requireSameOrigin(req, false);
  const input = createCakeSchema.parse(await parseBody(req));

  const ip = hash(clientIp(req), "ip");
  // Local development shares one address for every visitor, so the per-IP create limit would only get in the way.
  const n = process.env.NODE_ENV === "development" ? 0 : await counter().hit(`create:${ip}`, 3600);
  if (n > LIMITS.createPerIpPerHour) {
    throw new ApiError(429, "RATE_LIMIT", "That's a lot of cakes for one hour. Take a breather and try again a bit later.");
  }

  const db = repo();
  let slug = randomSlug();
  for (let i = 0; i < 5 && (await db.getCakeBySlug(slug)); i++) slug = randomSlug();
  if (await db.getCakeBySlug(slug)) return errorResponse(500, "SERVER", "Couldn't pick a link. Please try again.");

  const referredBy = input.ref && (await db.getCakeBySlug(input.ref)) ? input.ref : null;
  const ownerToken = randomToken();
  const recoveryToken = randomToken();
  const revealAt = revealAtFor(input.timezone);

  await db.createCake({
    slug,
    nickname: input.nickname,
    style: input.style,
    ownerTokenHash: hash(ownerToken, "owner"),
    recoveryTokenHash: hash(recoveryToken, "recovery"),
    timezone: input.timezone,
    revealAt,
    referredBy,
  });

  return json(
    { slug, recoveryToken, revealAt: revealAt.toISOString() },
    { status: 201, headers: { "Set-Cookie": cookieString(ownerCookieName(slug), ownerToken, 60 * 60 * 24 * 400) } },
  );
});
