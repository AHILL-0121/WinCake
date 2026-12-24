import { fraunces800, nunito700, nunito800, tamil700 } from "./font-data";

/**
 * Fonts for next/og (satori reads .woff, not .woff2). They are embedded as base64 in font-data.ts,
 * so nothing is read from disk at runtime: that failed inside Netlify's functions.
 * Tamil glyphs come from Noto Sans Tamil. Regenerate with `node scripts/embed-fonts.mjs`.
 */
const decode = (b64: string): ArrayBuffer => {
  const b = Buffer.from(b64, "base64");
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

let cache: { name: string; data: ArrayBuffer; weight: 700 | 800; style: "normal" }[] | null = null;

export async function ogFonts() {
  cache ??= [
    { name: "Fraunces", data: decode(fraunces800), weight: 800, style: "normal" },
    { name: "Nunito", data: decode(nunito700), weight: 700, style: "normal" },
    { name: "Nunito", data: decode(nunito800), weight: 800, style: "normal" },
    { name: "Noto Sans Tamil", data: decode(tamil700), weight: 700, style: "normal" },
  ];
  return cache;
}
