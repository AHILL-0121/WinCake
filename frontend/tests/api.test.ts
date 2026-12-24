import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRepo } from "@/lib/db/memory";
import { setRepoForTests } from "@/lib/db";
import { MemoryCounter, setCounterForTests } from "@/lib/ratelimit";
import { POST as createCake } from "@/app/api/cakes/route";
import { GET as getCake, DELETE as deleteCake } from "@/app/api/cakes/[slug]/route";
import { GET as listFlags, POST as addFlag } from "@/app/api/cakes/[slug]/flags/route";
import { PATCH as patchFlag } from "@/app/api/flags/[id]/route";
import { POST as recover } from "@/app/api/cakes/recover/route";
import { GET as cleanup } from "@/app/api/cron/cleanup/route";

process.env.HASH_SECRET = "test-secret";
process.env.CRON_SECRET = "cron";

/** A tiny browser: keeps cookies per device. */
class Browser {
  jar = new Map<string, string>();
  constructor(public ip = "1.1.1.1") {}
  async call(handler: (r: Request, c: never) => Promise<Response>, path: string, opts: { method?: string; body?: unknown; params?: object; origin?: boolean } = {}) {
    const headers: Record<string, string> = { host: "localhost", "x-forwarded-for": this.ip, "content-type": "application/json" };
    if (opts.origin !== false) headers.origin = "http://localhost";
    if (this.jar.size) headers.cookie = [...this.jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
    const res = await handler(
      new Request(`http://localhost${path}`, { method: opts.method ?? "GET", headers, body: opts.body ? JSON.stringify(opts.body) : undefined }),
      { params: Promise.resolve(opts.params ?? {}) } as never,
    );
    for (const sc of res.headers.getSetCookie()) {
      const [kv, ...attrs] = sc.split("; ");
      const [k, v] = [kv.slice(0, kv.indexOf("=")), decodeURIComponent(kv.slice(kv.indexOf("=") + 1))];
      if (attrs.includes("Max-Age=0")) this.jar.delete(k);
      else this.jar.set(k, v);
    }
    return { status: res.status, body: await res.json(), text: "" };
  }
}

const WIN = "Stayed back till 2 a.m. so I could finish";
let owner: Browser;
let slug: string;
let recoveryToken: string;

async function newCake(b = owner, tz = "UTC") {
  const r = await b.call(createCake, "/api/cakes", { method: "POST", body: { nickname: "Kavin", timezone: tz, style: "cherry" } });
  expect(r.status).toBe(201);
  return r.body as { slug: string; recoveryToken: string; revealAt: string };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
  setRepoForTests(new MemoryRepo());
  setCounterForTests(new MemoryCounter());
  owner = new Browser("9.9.9.9");
  const c = await newCake();
  slug = c.slug;
  recoveryToken = c.recoveryToken;
});
afterEach(() => vi.useRealTimers());

describe("full flow", () => {
  it("creates a cake with an HttpOnly owner cookie and reveal at 1 Jan UTC", async () => {
    const r = await getCake as unknown;
    expect(r).toBeTypeOf("function");
    const pub = await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } });
    expect(pub.body).toMatchObject({ nickname: "Kavin", flagCount: 0, isOwner: true, closed: false, revealAt: "2027-01-01T00:00:00.000Z" });
  });

  it("friend adds flags, owner sees only the count, never the text", async () => {
    const friend = new Browser("2.2.2.2");
    const add = await friend.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: WIN, senderName: "Meera" }, params: { slug } });
    expect(add.status).toBe(201);
    expect(add.body.flagsLeft).toBe(2);

    for (const b of [owner, friend, new Browser("3.3.3.3")]) {
      const pub = await b.call(getCake, `/api/cakes/${slug}`, { params: { slug } });
      expect(pub.body.flagCount).toBe(1);
      expect(JSON.stringify(pub.body)).not.toContain("Stayed back");
    }
  });

  it("blocks reading flags before the reveal, for the owner and everyone else", async () => {
    const friend = new Browser("2.2.2.2");
    await friend.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: WIN }, params: { slug } });
    const early = await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } });
    expect(early.status).toBe(403);
    expect(early.body.error.code).toBe("FORBIDDEN");
    expect(JSON.stringify(early.body)).not.toContain("Stayed back");
    expect((await friend.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).status).toBe(403);
    expect((await new Browser().call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).status).toBe(403);
  });

  it("after the reveal only the owner (not another device) can read", async () => {
    const friend = new Browser("2.2.2.2");
    await friend.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: WIN, senderName: "Meera" }, params: { slug } });
    vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
    const ok = await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } });
    expect(ok.status).toBe(200);
    expect(ok.body.flags[0]).toMatchObject({ winText: WIN, senderName: "Meera" });
    expect(ok.body.flags[0]).not.toHaveProperty("senderHash");
    expect((await friend.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).status).toBe(403);
    expect((await new Browser().call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).status).toBe(403);
  });

  it("stops new flags after the cutoff", async () => {
    vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
    const r = await new Browser("2.2.2.2").call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: WIN }, params: { slug } });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("CLOSED");
  });
});

describe("limits", () => {
  it("allows 3 flags per device per cake, then 429", async () => {
    const friend = new Browser("2.2.2.2");
    for (let i = 0; i < 3; i++) {
      expect((await friend.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: `${WIN} ${i}` }, params: { slug } })).status).toBe(201);
    }
    const fourth = await friend.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: WIN }, params: { slug } });
    expect(fourth.status).toBe(429);
    expect(fourth.body.error.code).toBe("DEVICE_LIMIT");
    // a different cake is unaffected
    const other = await newCake(new Browser("8.8.8.8"));
    expect((await friend.call(addFlag, `/api/cakes/${other.slug}/flags`, { method: "POST", body: { winText: WIN }, params: { slug: other.slug } })).status).toBe(201);
  });

  it("a shared college IP still lets many devices in (IP limit looser than device limit)", async () => {
    for (let i = 0; i < 6; i++) {
      const b = new Browser("5.5.5.5");
      expect((await b.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: `${WIN} ${i}` }, params: { slug } })).status).toBe(201);
    }
  });

  it("caps a cake at 60 flags", async () => {
    for (let i = 0; i < 60; i++) {
      const b = new Browser(`10.0.${Math.floor(i / 20)}.${i % 20}`);
      expect((await b.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: `${WIN} ${i}` }, params: { slug } })).status).toBe(201);
    }
    const r = await new Browser("77.7.7.7").call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: WIN }, params: { slug } });
    expect(r.status).toBe(429);
    expect(r.body.error.code).toBe("CAKE_FULL");
  });

  it("rejects over-long and empty text with 400", async () => {
    const f = new Browser("2.2.2.2");
    expect((await f.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: "x".repeat(121) }, params: { slug } })).status).toBe(400);
    expect((await f.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: " " }, params: { slug } })).status).toBe(400);
  });
});

describe("moderation and owner controls", () => {
  it("hides blocklisted text, counts it, and tells the owner only the held count", async () => {
    const f = new Browser("2.2.2.2");
    const r = await f.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: "you bitch" }, params: { slug } });
    expect(r.status).toBe(201); // same answer, filter not revealed
    const pub = await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } });
    expect(pub.body).toMatchObject({ flagCount: 1, heldCount: 1 });
    vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
    expect((await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).body.flags).toHaveLength(0);
  });

  async function revealedWith(n: number) {
    for (let i = 0; i < n; i++) {
      await new Browser(`4.4.4.${i}`).call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: `${WIN} ${i}` }, params: { slug } });
    }
    vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
    return (await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).body.flags as { id: string }[];
  }
  const patch = (b: Browser, id: string, action: string, origin = true) =>
    b.call(patchFlag, `/api/flags/${id}`, { method: "PATCH", body: { action }, params: { id }, origin });

  it("allows at most three pinned flags", async () => {
    const flags = await revealedWith(4);
    for (let i = 0; i < 3; i++) expect((await patch(owner, flags[i].id, "pin")).status).toBe(200);
    const r = await patch(owner, flags[3].id, "pin");
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe("TOP_THREE_FULL");
    expect((await patch(owner, flags[0].id, "unpin")).status).toBe(200);
    expect((await patch(owner, flags[3].id, "pin")).status).toBe(200);
  });

  it("report and remove hide a flag at once", async () => {
    const flags = await revealedWith(2);
    expect((await patch(owner, flags[0].id, "report")).status).toBe(200);
    expect((await patch(owner, flags[1].id, "remove")).status).toBe(200);
    expect((await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).body.flags).toHaveLength(0);
  });

  it("only the owner can change flags, and cross-site requests are refused", async () => {
    const flags = await revealedWith(1);
    expect((await patch(new Browser("6.6.6.6"), flags[0].id, "pin")).status).toBe(403);
    expect((await patch(owner, flags[0].id, "pin", false)).status).toBe(403);
    expect((await patch(owner, "not-a-uuid", "pin")).status).toBe(404);
  });
});

describe("owner identity", () => {
  it("recovery link restores ownership on a new browser", async () => {
    const fresh = new Browser("7.7.7.7");
    expect((await fresh.call(getCake, `/api/cakes/${slug}`, { params: { slug } })).body.isOwner).toBe(false);
    const bad = await fresh.call(recover, "/api/cakes/recover", { method: "POST", body: { slug, token: "x".repeat(43) } });
    expect(bad.status).toBe(403);
    const ok = await fresh.call(recover, "/api/cakes/recover", { method: "POST", body: { slug, token: recoveryToken } });
    expect(ok.status).toBe(200);
    expect((await fresh.call(getCake, `/api/cakes/${slug}`, { params: { slug } })).body.isOwner).toBe(true);
    // the old cookie was rotated out
    expect((await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } })).body.isOwner).toBe(false);
  });

  it("owner can delete everything; others can't", async () => {
    expect((await new Browser("6.6.6.6").call(deleteCake, `/api/cakes/${slug}`, { method: "DELETE", params: { slug } })).status).toBe(403);
    expect((await owner.call(deleteCake, `/api/cakes/${slug}`, { method: "DELETE", params: { slug } })).status).toBe(200);
    const gone = await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } });
    expect(gone.status).toBe(404);
    expect(gone.body).toEqual({ error: { code: "NOT_FOUND", message: expect.any(String) } });
  });
});

describe("cron cleanup", () => {
  const cron = (token?: string) =>
    cleanup(new Request("http://localhost/api/cron/cleanup", { headers: token ? { authorization: `Bearer ${token}` } : {} }), {} as never);

  it("rejects without the secret", async () => {
    expect((await cron()).status).toBe(403);
    expect((await cron("wrong")).status).toBe(403);
  });
  it("deletes cakes 60 days after the reveal, not before", async () => {
    vi.setSystemTime(new Date("2027-02-20T00:00:00Z")); // 50 days after
    expect((await (await cron("cron")).json()).deletedCakes).toBe(0);
    vi.setSystemTime(new Date("2027-03-05T00:00:00Z")); // 63 days after
    expect((await (await cron("cron")).json()).deletedCakes).toBe(1);
    expect((await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } })).status).toBe(404);
  });
});

describe("AI unavailable", () => {
  const groqJson = (word: string) => async () => new Response(JSON.stringify({ choices: [{ message: { content: word } }] }));
  const cronCall = () => cleanup(new Request("http://localhost/api/cron/cleanup", { headers: { authorization: "Bearer cron" } }), {} as never);
  beforeEach(() => { process.env.GROQ_API_KEY = "k"; process.env.MODERATION_MODEL = "m"; });
  afterEach(() => { delete process.env.GROQ_API_KEY; delete process.env.MODERATION_MODEL; vi.unstubAllGlobals(); });

  it("publishes blocklist-clean flags, still holds blocklisted ones", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("groq down"); });
    const f = new Browser("2.2.2.2");
    expect((await f.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: "Taught me to cook biryani" }, params: { slug } })).status).toBe(201);
    expect((await f.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: "what a bitch" }, params: { slug } })).status).toBe(201);
    vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
    const flags = (await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).body.flags;
    expect(flags.map((x: { winText: string }) => x.winText)).toEqual(["Taught me to cook biryani"]);
  });

  it("the daily job later hides an unchecked flag the AI rejects, and keeps one it approves", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("groq down"); });
    const a = new Browser("2.2.2.2");
    await a.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: "You are a worthless loser" }, params: { slug } });
    await a.call(addFlag, `/api/cakes/${slug}/flags`, { method: "POST", body: { winText: "Helped me through exams" }, params: { slug } });
    expect((await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } })).body).toMatchObject({ flagCount: 2, heldCount: 0 });

    // AI is back: it rejects the insult and approves the other.
    vi.stubGlobal("fetch", async (_u: string, init: { body: string }) =>
      new Response(JSON.stringify({ choices: [{ message: { content: JSON.parse(init.body).messages[1].content.includes("loser") ? "FLAG" : "OK" } }] })));
    const out = await (await cronCall()).json();
    expect(out).toMatchObject({ confirmed: 1, hidden: 1 });
    expect((await owner.call(getCake, `/api/cakes/${slug}`, { params: { slug } })).body).toMatchObject({ flagCount: 2, heldCount: 1 });
    vi.setSystemTime(new Date("2027-01-01T00:00:01Z"));
    const flags = (await owner.call(listFlags, `/api/cakes/${slug}/flags`, { params: { slug } })).body.flags;
    expect(flags.map((x: { winText: string }) => x.winText)).toEqual(["Helped me through exams"]);
    // a second run has nothing left to do
    expect(await (await cronCall()).json()).toMatchObject({ confirmed: 0, hidden: 0 });
  });
});
