// Load test for POST /api/cakes/[slug]/flags.
// Usage: BASE_URL=http://localhost:3000 node scripts/loadtest.mjs [requests=200] [concurrency=20]
// Each request uses a fresh device (no cookie) and a fresh IP header, and spreads
// across several cakes so the 60-flag cap does not dominate the result.
// Pass criteria (plan target): zero 5xx, p95 under 800 ms.
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const total = Number(process.argv[2] ?? 200);
const conc = Number(process.argv[3] ?? 20);
const origin = new URL(BASE).origin;

async function mkCake(i) {
  const r = await fetch(`${BASE}/api/cakes`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-forwarded-for": `10.9.${i}.1` },
    body: JSON.stringify({ nickname: `Load ${i}`, timezone: "UTC" }),
  });
  if (!r.ok) throw new Error(`create cake failed: ${r.status}`);
  return (await r.json()).slug;
}

const cakes = await Promise.all(Array.from({ length: Math.ceil(total / 50) }, (_, i) => mkCake(i)));
const times = [];
const codes = {};
let next = 0;

async function worker() {
  while (true) {
    const n = next++;
    if (n >= total) return;
    const slug = cakes[n % cakes.length];
    const t = performance.now();
    const r = await fetch(`${BASE}/api/cakes/${slug}/flags`, {
      method: "POST",
      headers: { "content-type": "application/json", origin, "x-forwarded-for": `172.16.${(n >> 8) & 255}.${n & 255}` },
      body: JSON.stringify({ winText: `Helped me through exams ${n}`, senderName: "Load" }),
    });
    times.push(performance.now() - t);
    codes[r.status] = (codes[r.status] ?? 0) + 1;
    await r.arrayBuffer();
  }
}

const start = performance.now();
await Promise.all(Array.from({ length: conc }, worker));
const secs = (performance.now() - start) / 1000;
times.sort((a, b) => a - b);
const q = (p) => times[Math.min(times.length - 1, Math.floor(times.length * p))].toFixed(0);
const fives = Object.entries(codes).filter(([c]) => c.startsWith("5")).reduce((s, [, n]) => s + n, 0);
console.log({ total, conc, rps: (total / secs).toFixed(1), p50: q(0.5), p95: q(0.95), max: q(1), codes });
console.log(fives === 0 && Number(q(0.95)) < 800 ? "PASS" : "FAIL");
process.exit(fives === 0 ? 0 : 1);
