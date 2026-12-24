import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { MemoryRepo } from "@/lib/db/memory";
import { setRepoForTests } from "@/lib/db";
import { MemoryCounter, setCounterForTests } from "@/lib/ratelimit";
import { POST as createCake } from "@/app/api/cakes/route";
import { POST as addFlag } from "@/app/api/cakes/[slug]/flags/route";
import { GET as invite } from "@/app/api/cakes/[slug]/invite/route";
import { CARD_SIZE, FORMATS } from "@/lib/card";
import { INVITE_VARIANTS } from "@/lib/invite";

process.env.HASH_SECRET = "t";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
  setRepoForTests(new MemoryRepo());
  setCounterForTests(new MemoryCounter());
});
afterEach(() => vi.useRealTimers());

const req = (path: string, init: RequestInit & { cookie?: string } = {}) =>
  new Request(`http://localhost${path}`, { ...init, headers: { host: "localhost", origin: "http://localhost", "content-type": "application/json", ...(init.cookie ? { cookie: init.cookie } : {}) } });

async function cakeWith(style: string, flags: number, nickname = "கவின் Kavin") {
  setCounterForTests(new MemoryCounter());
  const c = await createCake(req("/api/cakes", { method: "POST", body: JSON.stringify({ nickname, timezone: "UTC", style }) }), {} as never);
  const { slug } = await c.json();
  const cookie = c.headers.getSetCookie()[0].split(";")[0];
  const p = { params: Promise.resolve({ slug }) };
  for (let i = 0; i < flags; i++) await addFlag(req(`/api/cakes/${slug}/flags`, { method: "POST", body: JSON.stringify({ winText: `win ${i}` }) }), p);
  return { slug, cookie, p };
}

describe("invite card", () => {
  it("is owner-only and works straight away, before the reveal", async () => {
    const { slug, cookie, p } = await cakeWith("cherry", 2);
    expect((await invite(req(`/api/cakes/${slug}/invite`, { cookie }), p)).status).toBe(200);
    expect((await invite(req(`/api/cakes/${slug}/invite`), p)).status).toBe(403);
    expect((await invite(req(`/api/cakes/${slug}/invite?variant=spam`, { cookie }), p)).status).toBe(400);
    expect((await invite(req(`/api/cakes/${slug}/invite?format=wide`, { cookie }), p)).status).toBe(400);
  });

  it("renders every variant x format x theme at the right size", async () => {
    const dir = process.env.INVITE_DIR;
    if (dir) mkdirSync(dir, { recursive: true });
    for (const [style, flags] of [["cherry", 0], ["pistachio", 4], ["cocoa", 9], ["vanilla", 16]] as const) {
      const { slug, cookie, p } = await cakeWith(style, flags);
      for (const variant of INVITE_VARIANTS) for (const format of FORMATS) {
        const res = await invite(req(`/api/cakes/${slug}/invite?variant=${variant}&format=${format}`, { cookie }), p);
        expect(res.headers.get("content-type")).toBe("image/png");
        const buf = Buffer.from(await res.arrayBuffer());
        expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([CARD_SIZE[format].width, CARD_SIZE[format].height]);
        if (dir) writeFileSync(`${dir}/${style}-${flags}-${variant}-${format}.png`, buf);
      }
    }
  }, 120000);
});
