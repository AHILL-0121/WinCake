import { ApiError, clientIp, cookieString, json, loadCake, ownerCookieName, parseBody, requireSameOrigin, route } from "@/lib/api";
import { LIMITS } from "@/lib/config";
import { hash, randomToken, safeEqual } from "@/lib/crypto";
import { repo } from "@/lib/db";
import { counter } from "@/lib/ratelimit";
import { recoverSchema } from "@/lib/validation";

/** Swap the private recovery token for a fresh owner cookie. */
export const POST = route(async (req: Request) => {
  requireSameOrigin(req, true);
  const { slug, token } = recoverSchema.parse(await parseBody(req));
  const n = await counter().hit(`recover:${hash(clientIp(req), "ip")}`, 3600);
  if (n > LIMITS.recoverPerIpPerHour) {
    throw new ApiError(429, "RATE_LIMIT", "Too many tries. Please wait a while and try again.");
  }
  const cake = await loadCake(slug);
  if (!safeEqual(hash(token, "recovery"), cake.recoveryTokenHash)) {
    throw new ApiError(403, "FORBIDDEN", "That recovery link isn't right. Check you copied the whole thing.");
  }
  const ownerToken = randomToken();
  await repo().setOwnerTokenHash(cake.id, hash(ownerToken, "owner"));
  return json(
    { slug: cake.slug },
    { headers: { "Set-Cookie": cookieString(ownerCookieName(cake.slug), ownerToken, 60 * 60 * 24 * 400) } },
  );
});
