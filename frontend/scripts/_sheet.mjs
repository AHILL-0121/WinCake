// Stitches frame PNGs into one contact sheet using Chrome (no image libs needed).
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
const [dir, out, ...names] = process.argv.slice(2);
const rows = names.map((n) => [0,1,2,3,4,5].map((i) => `data:image/png;base64,${readFileSync(`${dir}/${n}-${i}.png`).toString("base64")}`));
const html = `<body style="margin:0;background:#FFF8F4;font:700 14px sans-serif">${rows.map((r, k) => `<div style="display:flex;align-items:center"><b style="width:90px;padding-left:8px">${names[k]}</b>${r.map((s) => `<img src="${s}" width="170">`).join("")}</div>`).join("")}</body>`;
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage(); await p.setViewport({ width: 90 + 170 * 6, height: 200 * names.length });
await p.setContent(html); await p.screenshot({ path: out, fullPage: true }); await b.close();
