import { ImageResponse } from "next/og";
import { repo } from "@/lib/db";
import { ogFonts } from "@/lib/fonts";
import { buildLinkPreview, OG_SIZE } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "A sealed WinCake with Crumb the cupcake";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cake = await repo().getCakeBySlug(slug);
  const n = cake ? await repo().countFlags(cake.id) : { visible: 0, held: 0 };
  return new ImageResponse(
    buildLinkPreview({ kind: "cake", nickname: cake?.nickname ?? "A friend", count: n.visible + n.held, style: cake?.style ?? "cherry" }),
    { ...size, fonts: await ogFonts() },
  );
}
