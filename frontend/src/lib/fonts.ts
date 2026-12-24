import { readFile } from "node:fs/promises";

/**
 * Fonts for next/og. Each `new URL("literal", import.meta.url)` is picked up by the bundler,
 * so the files ship with the deployment (Netlify, Vercel, anywhere) instead of being read
 * from node_modules at runtime. Satori reads .woff, not .woff2. Tamil glyphs: Noto Sans Tamil.
 */
async function read(url: URL): Promise<ArrayBuffer> {
  if (url.protocol === "file:") {
    const b = await readFile(url);
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  }
  return (await fetch(url)).arrayBuffer();
}

let cache: Promise<{ name: string; data: ArrayBuffer; weight: 700 | 800; style: "normal" }[]> | null = null;

export function ogFonts() {
  cache ??= Promise.all([
    read(new URL("../assets/fonts/fraunces-latin-800-normal.woff", import.meta.url)),
    read(new URL("../assets/fonts/nunito-latin-700-normal.woff", import.meta.url)),
    read(new URL("../assets/fonts/nunito-latin-800-normal.woff", import.meta.url)),
    read(new URL("../assets/fonts/noto-sans-tamil-tamil-700-normal.woff", import.meta.url)),
  ]).then(([fr, n7, n8, ta]) => [
    { name: "Fraunces", data: fr, weight: 800 as const, style: "normal" as const },
    { name: "Nunito", data: n7, weight: 700 as const, style: "normal" as const },
    { name: "Nunito", data: n8, weight: 800 as const, style: "normal" as const },
    { name: "Noto Sans Tamil", data: ta, weight: 700 as const, style: "normal" as const },
  ]);
  return cache;
}
