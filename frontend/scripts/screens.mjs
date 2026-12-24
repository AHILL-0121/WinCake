// Drives the real app in Chrome at several viewport sizes and saves screenshots + layout checks.
// Run: node --env-file=.env.local scripts/screens.mjs <baseUrl> <outDir>
import puppeteer from "puppeteer-core";
import { neon } from "@neondatabase/serverless";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "./shots";
mkdirSync(OUT, { recursive: true });
const sql = neon(process.env.DATABASE_URL);
const SIZES = {
  mobile360: { width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  mobile390: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet768: { width: 768, height: 1024, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { width: 1366, height: 800, deviceScaleFactor: 1 },
  wide1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
};
const only = process.argv[4] ? process.argv[4].split(",") : Object.keys(SIZES);
const problems = [];
const note = (size, page, msg) => { problems.push(`${size} · ${page}: ${msg}`); console.log("ISSUE", size, page, msg); };

const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function audit(page, size, name) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const small = [];
    document.querySelectorAll("button, a.btn, input, textarea, a[href]").forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      const cls = el.className?.toString() ?? "";
      const tiny = el.classList.contains("link") || el.closest("p") || el.tagName === "A" && !cls.includes("btn");
      if (!tiny && b.height < 47.5) small.push(`${el.tagName.toLowerCase()}"${(el.innerText || el.placeholder || "").slice(0, 24)}" ${Math.round(b.height)}px`);
    });
    const over = [];
    document.querySelectorAll("body *").forEach((el) => { const b = el.getBoundingClientRect(); if (b.width && (b.right > vw + 1 || b.left < -1)) over.push(el.tagName.toLowerCase() + "." + (el.className?.toString() ?? "").slice(0, 30)); });
    return { vw, sw: document.documentElement.scrollWidth, small, over: over.slice(0, 4) };
  });
  if (r.sw > r.vw + 1) note(size, name, `horizontal scroll (scrollWidth ${r.sw} > ${r.vw})`);
  if (r.over.length) note(size, name, `elements outside viewport: ${r.over.join(", ")}`);
  if (r.small.length) note(size, name, `tap targets under 48px: ${r.small.join("; ")}`);
}
async function shot(page, size, name, full = true) {
  await sleep(500);
  await page.screenshot({ path: `${OUT}/${size}-${name}.png`, fullPage: full });
  await audit(page, size, name);
}

for (const size of only) {
  console.log("==", size);
  const vp = SIZES[size];
  const ctxOwner = await browser.createBrowserContext();
  const owner = await ctxOwner.newPage();
  await owner.setViewport(vp);
  await owner.setExtraHTTPHeaders({ "x-forwarded-for": `60.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}` });
  const errs = [];
  owner.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  owner.on("pageerror", (e) => errs.push(String(e)));

  // 1. Landing -> create
  await owner.goto(BASE, { waitUntil: "networkidle0" });
  await shot(owner, size, "1-landing");
  await owner.type("#nick", "Kavin ZZ-screens");
  await owner.click('[aria-label="Frosting style"] button:nth-child(2)');
  await shot(owner, size, "1b-landing-filled");
  await Promise.all([owner.waitForNavigation({ waitUntil: "networkidle0" }), owner.click("form .btn")]);
  const slug = new URL(owner.url()).pathname.split("/").pop();
  console.log("cake", slug);
  await owner.waitForSelector(".stat");
  await shot(owner, size, "2-owner-empty");

  // 2. Friend flow in a separate browser context (no owner cookie)
  const ctxF = await browser.createBrowserContext();
  const friend = await ctxF.newPage();
  await friend.setViewport(vp);
  friend.on("console", (m) => m.type() === "error" && errs.push("friend: " + m.text()));
  await friend.goto(`${BASE}/c/${slug}`, { waitUntil: "networkidle0" });
  await shot(friend, size, "3-friend-empty");
  await friend.click('[aria-label="Starter prompts"] button');
  await friend.type("#win", "my ZZ-screens friend helped me when I had given up on DBMS");
  await friend.type("#from", "Arun");
  await shot(friend, size, "3b-friend-typing");
  // draft survives a reload
  await friend.reload({ waitUntil: "networkidle0" });
  const draft = await friend.$eval("#win", (e) => e.value);
  if (!draft.includes("DBMS")) note(size, "friend", "draft not restored after reload");
  await friend.click("form .btn");
  await friend.waitForFunction(() => document.body.innerText.includes("Flag planted"), { timeout: 15000 }).catch(() => note(size, "friend", "no 'Flag planted' screen"));
  await shot(friend, size, "4-friend-sent");

  // offline: text must be kept with Retry
  await friend.click("button.btn-alt").catch(() => {});
  await friend.type("#win", "offline test flag text");
  await friend.setOfflineMode(true);
  await friend.click("form .btn");
  await friend.waitForSelector(".note-err", { timeout: 8000 }).catch(() => note(size, "friend", "no offline error shown"));
  const kept = await friend.$eval("#win", (e) => e.value).catch(() => "");
  if (!kept.includes("offline test")) note(size, "friend-offline", "typed text lost when offline");
  await shot(friend, size, "4b-friend-offline");
  await friend.setOfflineMode(false);
  await friend.click(".note-err .link").catch(() => note(size, "friend-offline", "no Retry button"));
  await friend.waitForFunction(() => document.body.innerText.includes("Flag planted"), { timeout: 15000 }).catch(() => note(size, "friend-offline", "retry did not send"));

  // device limit screen: 3rd flag then limit
  await friend.click("button.btn-alt").catch(() => {});
  await friend.type("#win", "third flag from the same friend ZZ").catch(() => {});
  await friend.click("form .btn").catch(() => {});
  await sleep(1500);
  await friend.reload({ waitUntil: "networkidle0" });
  await shot(friend, size, "4c-friend-limit");

  // more flags from other devices via API so the cake grows
  for (let i = 0; i < 3; i++) {
    await fetch(`${BASE}/api/cakes/${slug}/flags`, { method: "POST", headers: { "content-type": "application/json", origin: new URL(BASE).origin, "x-forwarded-for": `44.${i}.9.9` }, body: JSON.stringify({ winText: `Showed up for me when it mattered ZZ ${i}`, senderName: ["Meera", "", "அருண்"][i] }) });
  }
  await owner.reload({ waitUntil: "networkidle0" });
  await shot(owner, size, "5-owner-dashboard");

  // 3. Reveal
  await sql`update cakes set reveal_at = now() - interval '1 minute' where slug=${slug}`;
  await owner.reload({ waitUntil: "networkidle0" });
  await shot(owner, size, "6-reveal-intro");
  await owner.click("main > button.btn");
  await owner.waitForSelector(".flagcard");
  await shot(owner, size, "7-reveal-flag");
  for (let k = 0; k < 2; k++) {
    await owner.evaluate(() => [...document.querySelectorAll("main button")].find((b) => b.textContent.includes("Add to my top three"))?.click());
    await sleep(700);
    const btns = await owner.$$("main .row button");
    if (btns[1]) await btns[1].click();
    await sleep(500);
  }
  await sleep(1500);
  await owner.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot(owner, size, "8-reveal-card");
  await owner.waitForFunction(() => { const i = document.querySelector("img[alt^='Your story card']"); return i && i.complete && i.naturalWidth > 0; }, { timeout: 8000 }).catch(() => {});
  const img = await owner.$("img[alt^='Your story card']");
  if (!img) note(size, "reveal", "story card image not shown after picking wins");
  else {
    const ok = await img.evaluate((i) => i.complete && i.naturalWidth === 1080 && i.naturalHeight === 1920);
    if (!ok) note(size, "reveal", "story card image did not load at 1080x1920");
  }
  await owner.evaluate(() => window.scrollTo(0, 0));
  await owner.click("button.chip:nth-of-type(1)");
  await sleep(600);
  await shot(owner, size, "9-reveal-unwrap-all");

  // friend after reveal
  await friend.reload({ waitUntil: "networkidle0" });
  await shot(friend, size, "10-friend-closed");

  // 404
  await friend.goto(`${BASE}/c/zzzzzzzz`, { waitUntil: "networkidle0" });
  await shot(friend, size, "11-not-found");

  // reduced motion variant of reveal
  const ctxR = await browser.createBrowserContext();
  await sql`select 1`;
  await owner.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await owner.reload({ waitUntil: "networkidle0" });
  await owner.click("main > button.btn").catch(() => {});
  await sleep(500);
  await shot(owner, size, "12-reveal-reduced-motion");
  await ctxR.close();

  const real = errs.filter((e) => !/Failed to load resource.*(403|404|429|ERR_INTERNET_DISCONNECTED)/.test(e));
  if (real.length) note(size, "console", real.slice(0, 3).join(" | "));
  await sql`delete from cakes where slug=${slug}`;
  await ctxOwner.close(); await ctxF.close();
}
await browser.close();
console.log(problems.length ? `\n${problems.length} issue(s)` : "\nno layout issues found");
