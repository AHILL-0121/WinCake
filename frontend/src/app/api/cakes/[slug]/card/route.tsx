import { ImageResponse } from "next/og";
import { z } from "zod";
import { ApiError, isOwnerOf, loadCake, route } from "@/lib/api";
import { canReadFlags } from "@/lib/access";
import { buildCard, CARD_SIZE, FORMATS, LAYOUTS } from "@/lib/card";
import { repo } from "@/lib/db";
import { ogFonts } from "@/lib/fonts";

type Ctx = { params: Promise<{ slug: string }> };

const query = z.object({
  layout: z.enum(LAYOUTS).default("stack"),
  format: z.enum(FORMATS).default("story"),
  sample: z.enum(["1"]).optional(),
});

/** Made-up wins for the pre-reveal preview. Real flags are never used before the reveal. */
const SAMPLE_WINS = [
  { text: "Stayed back till 2 a.m. so I could finish my project", by: "A friend" },
  { text: "Never once made me feel dumb for asking", by: "Another friend" },
  { text: "Showed up on the day I needed it most", by: "A third friend" },
];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const fallbackSvg = (nick: string, wins: string[], w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="#FFF8F4"/><rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="40" fill="none" stroke="#3B2621" stroke-width="8"/>
<text x="${w / 2}" y="${h > 1500 ? 360 : 150}" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="56" fill="#3B2621">${esc(nick)} thought 2026 was small.</text>
<text x="${w / 2}" y="${h > 1500 ? 450 : 230}" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="56" fill="#C8243F">Their friends disagreed.</text>
${wins.map((t, i) => `<text x="100" y="${(h > 1500 ? 650 : 400) + i * 150}" font-family="Arial,sans-serif" font-weight="700" font-size="38" fill="#3B2621">${esc(t.slice(0, 48))}</text>`).join("")}</svg>`;

/**
 * Owner-only share card after the reveal.
 * ?sample=1 gives the owner a labelled SAMPLE preview with made-up wins at any time.
 * ?format=story (1080x1920: Instagram Story, WhatsApp Status) | square (1080x1080: chats)
 * ?layout=stack | quote | cake. Colours follow the cake's frosting. Falls back to a plain SVG if rendering fails.
 */
export const GET = route(async (req: Request, { params }: Ctx) => {
  const { slug } = await params;
  const cake = await loadCake(slug);
  const url = new URL(req.url);
  const isSample = url.searchParams.get("sample") === "1";
  const owner = isOwnerOf(req, cake);
  if (isSample ? !owner : !canReadFlags(cake, owner)) {
    throw new ApiError(403, "FORBIDDEN", isSample ? "Only the owner can preview the card." : "The card is only available to the owner after the reveal.");
  }
  const parsed = query.safeParse({
    layout: url.searchParams.get("layout") ?? undefined,
    format: url.searchParams.get("format") ?? undefined,
    sample: url.searchParams.get("sample") ?? undefined,
  });
  if (!parsed.success) throw new ApiError(400, "INVALID", "Unknown card layout or format.");
  const { layout, format } = parsed.data;

  const db = repo();
  let wins: { text: string; by: string }[];
  let friends: number;
  if (isSample) {
    const n = await db.countFlags(cake.id);
    wins = SAMPLE_WINS;
    friends = Math.max(3, n.visible + n.held);
  } else {
    const visible = await db.listVisibleFlags(cake.id);
    const picked = visible.filter((f) => f.pinned).slice(0, 3);
    if (picked.length === 0) throw new ApiError(409, "CONFLICT", "Pick your top three wins first, then the card appears.");
    wins = picked.map((f) => ({ text: f.winText, by: f.senderName || "A friend" }));
    friends = visible.length;
  }

  const host = (process.env.APP_URL ?? "wincake.app").replace(/^https?:\/\//, "");
  const headers = { "Cache-Control": "private, no-store" };
  const { width, height } = CARD_SIZE[format];

  try {
    const img = new ImageResponse(
      buildCard({ nickname: cake.nickname, slug: cake.slug, style: cake.style, host, wins, friends, layout, format, sample: isSample }),
      { width, height, fonts: await ogFonts(), headers },
    );
    const buf = await img.arrayBuffer(); // render now so failures reach the fallback
    return new Response(buf, { headers: { "Content-Type": "image/png", ...headers } });
  } catch (e) {
    console.error("card render failed, using fallback", e);
    return new Response(fallbackSvg(cake.nickname, wins.map((w) => w.text), width, height), {
      headers: { "Content-Type": "image/svg+xml", ...headers },
    });
  }
});
