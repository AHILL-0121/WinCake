import { ImageResponse } from "next/og";
import { repo } from "@/lib/db";
import { buildLinkPreview, OG_SIZE } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Crumb, the WinCake cupcake";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cake = await repo().getCakeBySlug(slug);
  const n = cake ? await repo().countFlags(cake.id) : { visible: 0, held: 0 };
  return new ImageResponse(
    buildLinkPreview({ count: n.visible + n.held, style: cake?.style ?? "cherry" }),
    size,
  );
}
