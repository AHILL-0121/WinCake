// Captures frame sequences of Crumb reactions from the dev-only /crumb page.
// Run: node scripts/crumb-frames.mjs http://localhost:3000 <outDir> [action,action...]
import puppeteer from "puppeteer-core";
const BASE = process.argv[2], OUT = process.argv[3];
const actions = (process.argv[4] ?? "spin,cheer,cherrypop,flinch,dizzy,backflip,tongue,yum,wow,wink,shrug,tilt").split(",");
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage();
await p.setViewport({ width: 480, height: 700, deviceScaleFactor: 1 });
const errs = [];
p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
p.on("pageerror", (e) => errs.push(String(e)));
await p.goto(`${BASE}/crumb`, { waitUntil: "networkidle0" });
const stage = await p.$('[data-testid="stage"]');
const box = await stage.boundingBox();
const clip = { x: box.x + box.width / 2 - 170, y: box.y - 40, width: 340, height: box.height + 70 };
const delays = [0, 160, 200, 220, 260, 320]; // cumulative gaps between frames
for (const a of actions) {
  await p.click(`[data-action="${a}"]`);
  let i = 0;
  for (const d of delays) { await new Promise((r) => setTimeout(r, d)); await p.screenshot({ path: `${OUT}/${a}-${i++}.png`, clip }); }
  await new Promise((r) => setTimeout(r, 900));
}
// poke by tapping Crumb itself, and cursor eye-tracking
await p.mouse.move(10, 10); await new Promise((r) => setTimeout(r, 500));
await p.screenshot({ path: `${OUT}/gaze-topleft.png`, clip });
await p.mouse.move(470, 690); await new Promise((r) => setTimeout(r, 500));
await p.screenshot({ path: `${OUT}/gaze-bottomright.png`, clip });
const pokes = await p.$('button[aria-label="Poke Crumb"]'); await pokes[pokes.length - 1].click(); await new Promise((r) => setTimeout(r, 300));
await p.screenshot({ path: `${OUT}/poke.png`, clip });
console.log(errs.length ? "CONSOLE ERRORS:\n" + errs.join("\n") : "no console errors");
await b.close();
