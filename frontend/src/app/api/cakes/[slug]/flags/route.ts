import {
  ApiError,
  DEVICE_COOKIE,
  clientIp,
  cookieString,
  isOwnerOf,
  json,
  loadCake,
  parseBody,
  readCookie,
  requireSameOrigin,
  route,
} from "@/lib/api";
import { canReadFlags, isClosed } from "@/lib/access";
import { LIMITS } from "@/lib/config";
import { hash, randomToken } from "@/lib/crypto";
import { repo } from "@/lib/db";
import { moderate } from "@/lib/moderation";
import { counter } from "@/lib/ratelimit";
import { createFlagSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ slug: string }> };

const YEAR = 60 * 60 * 24 * 365;

export const POST = route(async (req: Request, { params }: Ctx) => {
  requireSameOrigin(req, false);
  const { slug } = await params;
  const cake = await loadCake(slug);
  if (isClosed(cake)) {
    throw new ApiError(403, "CLOSED", "This cake has been opened, so new flags can't be added. You can bake your own!");
  }
  const input = createFlagSchema.parse(await parseBody(req));

  const device = readCookie(req, DEVICE_COOKIE) ?? randomToken(16);
  const deviceHash = hash(device, "device");
  const ipHash = hash(clientIp(req), "ip");
  const c = counter();
  const db = repo();

  const counts = await db.countFlags(cake.id);
  if (counts.total >= LIMITS.perCake) {
    throw new ApiError(429, "CAKE_FULL", `This cake is full: ${LIMITS.perCake} flags is the most one cake can hold.`);
  }
  // Burst guard, per IP, then looser per-IP-per-cake, then the strict per-device limit.
  if ((await c.hit(`burst:${ipHash}`, 60)) > 20) {
    throw new ApiError(429, "RATE_LIMIT", "Whoa, that's fast. Give it a minute and try again.");
  }
  if ((await c.hit(`i:${cake.id}:${ipHash}`, YEAR)) > LIMITS.perIpPerCake) {
    throw new ApiError(429, "RATE_LIMIT", "Lots of flags are coming from your network. Try again from another connection.");
  }
  const used = await c.hit(`d:${cake.id}:${deviceHash}`, YEAR);
  if (used > LIMITS.perDevicePerCake) {
    throw new ApiError(
      429,
      "DEVICE_LIMIT",
      `You've already added ${LIMITS.perDevicePerCake} flags to this cake. That's the limit, so every friend gets a turn.`,
    );
  }

  const verdict = await moderate(`${input.winText}${input.senderName ? ` ${input.senderName}` : ""}`);
  await db.createFlag({
    cakeId: cake.id,
    winText: input.winText,
    senderName: input.senderName ?? null,
    status: verdict.ok ? "visible" : "held",
    holdReason: verdict.ok ? (verdict.unchecked ? "unchecked" : null) : verdict.reason,
    senderHash: deviceHash,
  });

  // Same answer either way, so a held flag never reveals the filter.
  return json(
    { ok: true, flagsLeft: Math.max(0, LIMITS.perDevicePerCake - used) },
    { status: 201, headers: { "Set-Cookie": cookieString(DEVICE_COOKIE, device, YEAR) } },
  );
});

/** Owner only, and only once the reveal time has passed. */
export const GET = route(async (req: Request, { params }: Ctx) => {
  const { slug } = await params;
  const cake = await loadCake(slug);
  if (!canReadFlags(cake, isOwnerOf(req, cake))) {
    throw new ApiError(403, "FORBIDDEN", "Flags stay sealed until the reveal, and only the owner can open them.");
  }
  const list = await repo().listVisibleFlags(cake.id);
  return json({
    flags: list.map((f) => ({
      id: f.id,
      winText: f.winText,
      senderName: f.senderName,
      pinned: f.pinned,
      createdAt: f.createdAt.toISOString(),
    })),
  });
});
