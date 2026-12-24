import { crumbSvg, FROSTING, svgDataUri } from "./art";
import { moodFor } from "./config";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Link-preview image (WhatsApp, Instagram DMs, iMessage, X): only Crumb, centred,
 * so it survives the square crop chat apps use for thumbnails.
 * The home preview passes nothing; a cake passes its flag count and frosting.
 */
export function buildLinkPreview(cake?: { count: number; style: string }) {
  const mood = cake ? moodFor(cake.count, false) : "happy";
  const frost = FROSTING[cake?.style ?? "cherry"] ?? "#C8243F";
  const cherry = frost === "#FBE3D6" ? "#C8243F" : frost;

  return (
    <div style={{ width: OG_SIZE.width, height: OG_SIZE.height, display: "flex", alignItems: "center", justifyContent: "center", background: "#FFF8F4" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={svgDataUri(crumbSvg(mood, 600, cherry))} width={600} height={600} alt="" />
    </div>
  );
}
