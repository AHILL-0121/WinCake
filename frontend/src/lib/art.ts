import { layersFor, type MascotMood } from "./config";

/** Static, trusted SVG markup shared by React components and the OG image routes. */

const BASE = (cherry: string) => `
<path d="M22 52 L30 88 H70 L78 52Z" fill="#E7B98E" stroke="#3B2621" stroke-width="3" stroke-linejoin="round"/>
<path d="M38 56 V86 M50 56 V86 M62 56 V86" stroke="#3B2621" stroke-width="2" opacity=".35"/>
<path d="M16 54 C10 38 24 28 34 30 C36 18 64 18 66 30 C78 28 90 40 84 54Z" fill="#fff" stroke="#3B2621" stroke-width="3" stroke-linejoin="round"/>
<circle cx="50" cy="16" r="6" fill="${cherry}" stroke="#3B2621" stroke-width="3"/>`;

const FACES: Record<MascotMood, string> = {
  sleepy: `<path d="M32 44 q6 5 12 0 M56 44 q6 5 12 0" fill="none" stroke="#3B2621" stroke-width="3" stroke-linecap="round"/>
<circle cx="50" cy="52" r="3" fill="#3B2621"/>
<path d="M74 22 h8 l-8 9 h8" fill="none" stroke="#3B2621" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  curious: `<circle cx="38" cy="43" r="5" fill="#3B2621"/><circle cx="62" cy="43" r="5" fill="#3B2621"/>
<circle cx="40" cy="41" r="1.6" fill="#fff"/><circle cx="64" cy="41" r="1.6" fill="#fff"/>
<ellipse cx="50" cy="55" rx="3.5" ry="4.5" fill="#3B2621"/>`,
  happy: `<circle cx="38" cy="43" r="4.5" fill="#3B2621"/><circle cx="62" cy="43" r="4.5" fill="#3B2621"/>
<path d="M40 53 Q50 63 60 53" fill="none" stroke="#3B2621" stroke-width="3" stroke-linecap="round"/>
<circle cx="28" cy="52" r="4" fill="#C8243F" opacity=".35"/><circle cx="72" cy="52" r="4" fill="#C8243F" opacity=".35"/>`,
  overjoyed: `<path d="M32 44 Q38 36 44 44 M56 44 Q62 36 68 44" fill="none" stroke="#3B2621" stroke-width="3.2" stroke-linecap="round"/>
<path d="M38 52 Q50 68 62 52Z" fill="#3B2621"/><path d="M44 58 Q50 62 56 58" fill="#C8243F"/>
<path d="M12 30 l-6 -6 M88 30 l6 -6 M50 4 v-6" stroke="#C8243F" stroke-width="3" stroke-linecap="round"/>`,
};

export function crumbMarkup(mood: MascotMood, cherry = "#C8243F"): string {
  return BASE(cherry) + FACES[mood];
}

export function crumbSvg(mood: MascotMood, size = 100, cherry = "#C8243F"): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-8 -10 116 112">${crumbMarkup(mood, cherry)}</svg>`;
}

export const FROSTING: Record<string, string> = {
  cherry: "#C8243F",
  pistachio: "#5E8C4A",
  cocoa: "#6B4A3E",
  vanilla: "#FBE3D6",
};

/** Cake in a 220x240 box. Layers and flags grow with the count. */
export function cakeMarkup(count: number, style: string): string {
  const layers = layersFor(count);
  const frost = FROSTING[style] ?? FROSTING.cherry;
  const H = 38;
  const plateY = 222;
  let out = `<rect x="14" y="${plateY}" width="192" height="8" rx="4" fill="#3B2621"/>`;
  let topY = plateY;
  let topW = 0;
  for (let i = 0; i < layers; i++) {
    const w = 160 - i * 26;
    const x = 110 - w / 2;
    const y = plateY - H * (i + 1);
    out += `<rect x="${x}" y="${y}" width="${w}" height="${H}" rx="7" fill="${i % 2 ? "#F6E9E1" : "#FFFFFF"}" stroke="#3B2621" stroke-width="3"/>`;
    // drip edge
    const n = Math.max(3, Math.round(w / 22));
    const step = w / n;
    let d = `M${x} ${y + 4}`;
    for (let k = 0; k < n; k++) d += ` q${step / 4} ${k % 2 ? 12 : 20} ${step / 2} 0 q${step / 4} ${k % 2 ? 8 : 12} ${step / 2} 0`;
    out += `<path d="${d} V${y} H${x}Z" fill="${frost}" stroke="#3B2621" stroke-width="3" stroke-linejoin="round"/>`;
    topY = y;
    topW = w;
  }
  // flags poked into the top layer
  const shown = Math.min(count, 10);
  for (let i = 0; i < shown; i++) {
    const span = topW - 36;
    const fx = 110 - span / 2 + (shown === 1 ? span / 2 : (span * i) / (shown - 1));
    const h = 22 + ((i * 7) % 14);
    const col = i % 2 ? "#5E8C4A" : "#C8243F";
    const dir = i % 2 ? -1 : 1;
    out += `<path d="M${fx} ${topY + 2} V${topY - h}" stroke="#3B2621" stroke-width="3" stroke-linecap="round"/>`;
    out += `<path d="M${fx} ${topY - h} h${14 * dir} l${-4 * dir} 6 l${4 * dir} 6 h${-14 * dir}Z" fill="${col}" stroke="#3B2621" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  return out;
}

/** Tight viewBox: grows upward with each layer so the cake always fills its box. */
export function cakeBox(count: number) {
  const top = 222 - 38 * layersFor(count) - 52; // room for flags above the top layer
  return { y: top, h: 222 - top + 14, w: 220 };
}

export function cakeSvg(count: number, style: string, w = 220): string {
  const b = cakeBox(count);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${Math.round((w * b.h) / b.w)}" viewBox="0 ${b.y} ${b.w} ${b.h}">${cakeMarkup(count, style)}</svg>`;
}

export const svgDataUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
