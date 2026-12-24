import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { MemoryRepo } from "@/lib/db/memory";
import { setRepoForTests } from "@/lib/db";
import { MemoryCounter, setCounterForTests } from "@/lib/ratelimit";
import { POST as createCake } from "@/app/api/cakes/route";
import { GET as listFlags, POST as addFlag } from "@/app/api/cakes/[slug]/flags/route";
import { PATCH as patchFlag } from "@/app/api/flags/[id]/route";
import { GET as card } from "@/app/api/cakes/[slug]/card/route";
import { CARD_SIZE, FORMATS, LAYOUTS } from "@/lib/card";

process.env.HASH_SECRET = "t";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
  setRepoForTests(new MemoryRepo());
  setCounterForTests(new MemoryCounter());
});
afterEach(() => vi.useRealTimers());

const req = (path: string, init: RequestInit & { cookie?: string } = {}) =>
  new Request(`http://localhost${path}`, {
    ...init,
    headers: { host: "localhost", origin: "http://localhost", "content-type": "application/json", ...(init.cookie ? { cookie: init.cookie } : {}) },
  });

async function revealedCake(style: string, winTexts: string[], pickN: number) {
  setCounterForTests(new MemoryCounter()); // each cake is its own visitor session
  const c = await createCake(req("/api/cakes", { method: "POST", body: JSON.stringify({ nickname: "கவின் Kavin", timezone: "UTC", style }) }), {} as never);
  const { slug } = await c.json();
  const cookie = c.headers.getSetCookie()[0].split(";")[0];
  const p = { params: Promise.resolve({ slug }) };
  for (const [i, t] of winTexts.entries()) {
    await addFlag(req(`/api/cakes/${slug}/flags`, { method: "POST", body: JSON.stringify({ winText: t, senderName: i % 2 ? "Meera" : "அருண்" }) }), p);
  }
  vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
  const { flags } = await (await listFlags(req(`/api/cakes/${slug}/flags`, { cookie }), p)).json();
  for (const f of flags.slice(0, pickN)) {
    await patchFlag(req(`/api/flags/${f.id}`, { method: "PATCH", cookie, body: JSON.stringify({ action: "pin" }) }), { params: Promise.resolve({ id: f.id }) });
  }
  return { slug, cookie, p };
}

const WINS = [
  "எனக்கு உதவி செய்தாய், நன்றி",
  "Stayed back till 2 a.m. so I could finish my project",
  "Never once made me feel dumb for asking",
  "Always shows up when it matters",
  "Made the whole hostel laugh on the worst day",
  "Taught me to cook biryani",
  "Helped me through exams",
  "Called to check on me",
  "Never gave up on our project",
];

describe("share card", () => {
  it("is owner-only, needs picks, and rejects unknown options", async () => {
    const { slug, cookie, p } = await revealedCake("cherry", WINS.slice(0, 3), 0);
    expect((await card(req(`/api/cakes/${slug}/card`, { cookie }), p)).status).toBe(409); // nothing picked yet
    const picked = await revealedCakeAlreadyPicked(slug, cookie);
    expect(picked).toBe(true);
    expect((await card(req(`/api/cakes/${slug}/card`), p)).status).toBe(403); // no cookie
    expect((await card(req(`/api/cakes/${slug}/card?layout=nope`, { cookie }), p)).status).toBe(400);
    expect((await card(req(`/api/cakes/${slug}/card?format=wide`, { cookie }), p)).status).toBe(400);
  });

  it("renders every layout x format x frosting theme at the right size, and themes differ", async () => {
    const dir = process.env.CARD_DIR;
    if (dir) mkdirSync(dir, { recursive: true });
    const bytesByStyle: Record<string, string> = {};
    for (const style of ["cherry", "pistachio", "cocoa", "vanilla"]) {
      const { slug, cookie, p } = await revealedCake(style, WINS, 3);
      for (const layout of LAYOUTS) {
        for (const format of FORMATS) {
          const res = await card(req(`/api/cakes/${slug}/card?layout=${layout}&format=${format}`, { cookie }), p);
          expect(res.status).toBe(200);
          expect(res.headers.get("content-type")).toBe("image/png"); // not the SVG fallback
          const buf = Buffer.from(await res.arrayBuffer());
          expect(buf.readUInt32BE(16)).toBe(CARD_SIZE[format].width);
          expect(buf.readUInt32BE(20)).toBe(CARD_SIZE[format].height);
          if (dir) writeFileSync(`${dir}/${style}-${layout}-${format}.png`, buf);
          if (layout === "stack" && format === "story") bytesByStyle[style] = buf.toString("base64").slice(0, 4000);
        }
      }
      vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
    }
    expect(new Set(Object.values(bytesByStyle)).size).toBe(4);
  }, 120000);
});

describe("pre-reveal sample preview", () => {
  it("is owner-only, works before the reveal, and never needs real flags", async () => {
    setCounterForTests(new MemoryCounter());
    const c = await createCake(req("/api/cakes", { method: "POST", body: JSON.stringify({ nickname: "Kavin", timezone: "UTC", style: "cocoa" }) }), {} as never);
    const { slug } = await c.json();
    const cookie = c.headers.getSetCookie()[0].split(";")[0];
    const p = { params: Promise.resolve({ slug }) };
    // still sealed: the real card is refused, the sample is allowed for the owner only
    expect((await card(req(`/api/cakes/${slug}/card`, { cookie }), p)).status).toBe(403);
    const ok = await card(req(`/api/cakes/${slug}/card?sample=1&layout=quote&format=square`, { cookie }), p);
    expect(ok.status).toBe(200);
    const buf = Buffer.from(await ok.arrayBuffer());
    expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([1080, 1080]);
    expect((await card(req(`/api/cakes/${slug}/card?sample=1`), p)).status).toBe(403);
  }, 30000);
});

const LONG = ["A".repeat(0) + "Stayed up all night helping me debug my final year project when you had your own exam the next morning", "எனக்கு எப்போதும் உதவி செய்தாய், என் கடினமான நாட்களில் என்னுடன் இருந்து எனக்கு நம்பிக்கை கொடுத்தாய்", "You believed in me before I believed in myself, and you never once made me feel small for asking"];

describe("worst case", () => {
  it("renders three near-limit wins in every layout and format", async () => {
    const dir = process.env.CARD_DIR;
    for (const w of LONG) expect([...w].length).toBeLessThanOrEqual(120);
    const { slug, cookie, p } = await revealedCake("cherry", LONG, 3);
    for (const layout of LAYOUTS) for (const format of FORMATS) {
      const res = await card(req(`/api/cakes/${slug}/card?layout=${layout}&format=${format}`, { cookie }), p);
      expect(res.headers.get("content-type")).toBe("image/png");
      if (dir) writeFileSync(`${dir}/long-${layout}-${format}.png`, Buffer.from(await res.arrayBuffer()));
    }
  }, 60000);
});

async function revealedCakeAlreadyPicked(slug: string, cookie: string) {
  const p = { params: Promise.resolve({ slug }) };
  const { flags } = await (await listFlags(req(`/api/cakes/${slug}/flags`, { cookie }), p)).json();
  for (const f of flags.slice(0, 3)) {
    await patchFlag(req(`/api/flags/${f.id}`, { method: "PATCH", cookie, body: JSON.stringify({ action: "pin" }) }), { params: Promise.resolve({ id: f.id }) });
  }
  return true;
}
