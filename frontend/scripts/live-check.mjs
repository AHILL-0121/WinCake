// End-to-end check against a running server wired to REAL Neon, Upstash and Groq.
// Run: node --env-file=.env.local scripts/live-check.mjs http://localhost:3057
// Creates throwaway cakes (nickname "ZZ live-check") and deletes them at the end.
import { neon } from "@neondatabase/serverless";
const BASE = process.argv[2] ?? "http://localhost:3000";
const origin = new URL(BASE).origin;
const sql = neon(process.env.DATABASE_URL);
let fails = 0;
const ok = (c, m, extra = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${m}${extra ? "  " + extra : ""}`); if (!c) fails++; };

class Browser {
  jar = new Map();
  constructor(ip) { this.ip = ip; }
  async call(method, path, body) {
    const headers = { "content-type": "application/json", origin, "x-forwarded-for": this.ip };
    if (this.jar.size) headers.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    for (const sc of r.headers.getSetCookie()) { const [kv] = sc.split(";"); const i = kv.indexOf("="); const k = kv.slice(0, i), v = kv.slice(i + 1); sc.includes("Max-Age=0") ? this.jar.delete(k) : this.jar.set(k, v); }
    const ct = r.headers.get("content-type") ?? "";
    return { status: r.status, ct, body: ct.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  }
}
const rnd = () => `${Math.floor(Math.random() * 200) + 20}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const owner = new Browser(rnd());
const created = [];

try {
  const c = await owner.call("POST", "/api/cakes", { nickname: "ZZ live-check", timezone: "Asia/Kolkata", style: "pistachio" });
  ok(c.status === 201 && c.body.slug, "create cake in Neon", c.body.revealAt);
  const slug = c.body.slug; created.push(slug);
  ok(c.body.revealAt === "2026-12-31T18:30:00.000Z", "reveal = 1 Jan 00:00 IST");
  const [row] = await sql`select owner_token_hash, recovery_token_hash from cakes where slug=${slug}`;
  ok(row && row.owner_token_hash.length === 64 && !JSON.stringify(row).includes(c.body.recoveryToken), "only token HASHES stored");

  const friend = new Browser(rnd());
  const f1 = await friend.call("POST", `/api/cakes/${slug}/flags`, { winText: "Helped me finish my project at 2 a.m.", senderName: "Meera" });
  ok(f1.status === 201 && f1.body.flagsLeft === 2, "friend adds flag (Redis device counter = 1)");
  const f2 = await friend.call("POST", `/api/cakes/${slug}/flags`, { winText: "Never made me feel dumb for asking" });
  const f3 = await friend.call("POST", `/api/cakes/${slug}/flags`, { winText: "Always shows up when it matters" });
  const f4 = await friend.call("POST", `/api/cakes/${slug}/flags`, { winText: "A fourth flag" });
  ok(f2.status === 201 && f3.status === 201 && f4.status === 429 && f4.body.error.code === "DEVICE_LIMIT", "4th flag from same device -> 429 (real Redis)");
  const pub = await friend.call("GET", `/api/cakes/${slug}`);
  ok(pub.body.flagsLeft === 0, "flagsLeft read back from Redis", `flagsLeft=${pub.body.flagsLeft}`);

  // Live Groq moderation
  const mean = new Browser(rnd());
  const m1 = await mean.call("POST", `/api/cakes/${slug}/flags`, { winText: "You are a worthless loser and nobody likes you" });
  const m2 = await mean.call("POST", `/api/cakes/${slug}/flags`, { winText: "Taught me to cook biryani, best teacher ever" });
  ok(m1.status === 201 && m2.status === 201, "moderation calls complete (Groq reachable)");
  const rows = await sql`select win_text, status, hold_reason from flags f join cakes c on c.id=f.cake_id where c.slug=${slug} order by f.created_at`;
  const byText = (t) => rows.find((r) => r.win_text.startsWith(t));
  ok(byText("Helped me finish").status === "visible", "Groq: kind text visible");
  ok(byText("Taught me").status === "visible", "Groq: kind text visible (2)", byText("Taught me").hold_reason ?? "");
  const loser = byText("You are a worthless");
  ok(loser.status === "held", "Groq: insult held", `reason=${loser.hold_reason}`);
  if (loser.hold_reason === "unchecked") console.log("WARN  Groq call failed or timed out; check GROQ_API_KEY / MODERATION_MODEL");

  const own = await owner.call("GET", `/api/cakes/${slug}`);
  ok(own.body.isOwner && own.body.flagCount === 5 && own.body.heldCount === 1, "owner sees count 5 (held 1), no text", JSON.stringify({ flagCount: own.body.flagCount, heldCount: own.body.heldCount }));
  ok(!JSON.stringify(own.body).includes("Helped me"), "public JSON has no flag text");
  const early = await owner.call("GET", `/api/cakes/${slug}/flags`);
  ok(early.status === 403, "owner cannot read flags before reveal");

  // Move the reveal into the past (test cake only) to exercise the post-reveal paths.
  await sql`update cakes set reveal_at = now() - interval '1 minute' where slug=${slug}`;
  const late = await friend.call("POST", `/api/cakes/${slug}/flags`, { winText: "too late" });
  ok(late.status === 403 && late.body.error.code === "CLOSED", "after cutoff: new flags refused");
  ok((await friend.call("GET", `/api/cakes/${slug}/flags`)).status === 403, "after reveal: friend still cannot read");
  const lst = await owner.call("GET", `/api/cakes/${slug}/flags`);
  ok(lst.status === 200 && lst.body.flags.length === 4, "after reveal: owner reads 4 visible flags (held one hidden)");
  const ids = lst.body.flags.map((f) => f.id);
  const pins = [];
  for (const id of ids.slice(0, 3)) pins.push((await owner.call("PATCH", `/api/flags/${id}`, { action: "pin" })).status);
  const fourth = await owner.call("PATCH", `/api/flags/${ids[3]}`, { action: "pin" });
  ok(pins.every((s) => s === 200) && fourth.status === 409, "pin 3 ok, 4th -> 409");
  const rep = await owner.call("PATCH", `/api/flags/${ids[3]}`, { action: "report" });
  ok(rep.status === 200, "report hides a flag");
  const card = await owner.call("GET", `/api/cakes/${slug}/card`);
  ok(card.status === 200 && card.ct.includes("png") && card.body.readUInt32BE(16) === 1080 && card.body.readUInt32BE(20) === 1920, "share card PNG 1080x1920 from live data");
  const og = await fetch(`${BASE}/c/${slug}/opengraph-image`);
  ok(og.status === 200 && (og.headers.get("content-type") ?? "").includes("png"), "link-preview image renders");

  // Recovery
  const fresh = new Browser(rnd());
  const bad = await fresh.call("POST", "/api/cakes/recover", { slug, token: "x".repeat(43) });
  const good = await fresh.call("POST", "/api/cakes/recover", { slug, token: c.body.recoveryToken });
  ok(bad.status === 403 && good.status === 200 && (await fresh.call("GET", `/api/cakes/${slug}`)).body.isOwner, "recovery link restores ownership");

  // Cron
  const noauth = await fetch(`${BASE}/api/cron/cleanup`);
  const cron = await fetch(`${BASE}/api/cron/cleanup`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  ok(noauth.status === 403 && cron.status === 200, "cron needs bearer secret", JSON.stringify(await cron.json()));
  await sql`update cakes set reveal_at = now() - interval '61 days' where slug=${slug}`;
  const cron2 = await (await fetch(`${BASE}/api/cron/cleanup`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).json();
  const left = await sql`select count(*)::int n from cakes where slug=${slug}`;
  const fl = await sql`select count(*)::int n from flags where cake_id not in (select id from cakes)`;
  ok(cron2.deletedCakes >= 1 && left[0].n === 0 && fl[0].n === 0, "60-day retention deletes cake and cascades flags", JSON.stringify(cron2));
} finally {
  for (const s of created) await sql`delete from cakes where slug=${s}`;
  const rest = await sql`select count(*)::int n from cakes where nickname='ZZ live-check'`;
  console.log(`cleanup: ${rest[0].n} test cakes left`);
}
console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
process.exit(fails ? 1 : 0);
