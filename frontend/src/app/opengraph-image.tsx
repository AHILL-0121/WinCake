import { ImageResponse } from "next/og";
import { ogFonts } from "@/lib/fonts";
import { buildLinkPreview, OG_SIZE } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "WinCake: your friends saw wins you didn't";

export default async function Image() {
  return new ImageResponse(buildLinkPreview({ kind: "home" }), { ...size, fonts: await ogFonts() });
}
