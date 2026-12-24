import { ImageResponse } from "next/og";
import { z } from "zod";
import { ApiError, isOwnerOf, loadCake, route } from "@/lib/api";
import { CARD_SIZE, FORMATS } from "@/lib/card";
import { repo } from "@/lib/db";
import { ogFonts } from "@/lib/fonts";
import { buildInvite, INVITE_VARIANTS } from "@/lib/invite";

type Ctx = { params: Promise<{ slug: string }> };

const query = z.object({
  variant: z.enum(INVITE_VARIANTS).default("ask"),
  format: z.enum(FORMATS).default("story"),
});

/**
 * Owner-only invite / promo card, available straight away (it shows the flag COUNT, never flag text).
 * ?variant=ask | tanglish | bake   ?format=story (1080x1920) | square (1080x1080)
 */
export const GET = route(async (req: Request, { params }: Ctx) => {
  const { slug } = await params;
  const cake = await loadCake(slug);
  if (!isOwnerOf(req, cake)) throw new ApiError(403, "FORBIDDEN", "Only the owner can make the invite card.");
  const url = new URL(req.url);
  const parsed = query.safeParse({
    variant: url.searchParams.get("variant") ?? undefined,
    format: url.searchParams.get("format") ?? undefined,
  });
  if (!parsed.success) throw new ApiError(400, "INVALID", "Unknown invite variant or format.");
  const { variant, format } = parsed.data;

  const n = await repo().countFlags(cake.id);
  const host = (process.env.APP_URL ?? "wincake.app").replace(/^https?:\/\//, "");
  const { width, height } = CARD_SIZE[format];
  const headers = { "Cache-Control": "private, no-store" };

  const img = new ImageResponse(
    buildInvite({ nickname: cake.nickname, slug: cake.slug, style: cake.style, host, count: n.visible + n.held, variant, format }),
    { width, height, fonts: await ogFonts(), headers },
  );
  return new Response(await img.arrayBuffer(), { headers: { "Content-Type": "image/png", ...headers } });
});
