import { ImageResponse } from "next/og";
import { buildLinkPreview, OG_SIZE } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Crumb, the WinCake cupcake";

export default async function Image() {
  return new ImageResponse(buildLinkPreview(), size);
}
