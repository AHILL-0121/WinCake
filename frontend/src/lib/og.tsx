import { crumbSvg, FROSTING, svgDataUri } from "./art";
import { moodFor } from "./config";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Link-preview card (WhatsApp, Instagram DMs, iMessage, X). Crumb is the hero.
 * It only ever shows the flag COUNT, never any flag text.
 */
export function buildLinkPreview(o: { kind: "home" } | { kind: "cake"; nickname: string; count: number; style: string }) {
  const home = o.kind === "home";
  const count = home ? 0 : o.count;
  const mood = home ? "happy" : moodFor(count, false);
  const frost = home ? "#C8243F" : FROSTING[o.style] ?? "#C8243F";
  const cherry = frost === "#FBE3D6" ? "#C8243F" : frost;

  const title = home ? "You think you did nothing in 2026?" : `${o.nickname} thinks they did nothing in 2026.`;
  const answer = home ? "Your friends disagree." : "Prove them wrong.";
  const sub = home ? "Bake a cake. Friends add sealed wins. It opens on 1 January." : "Add a flag. It stays sealed until 1 January.";
  const bubble = home ? "psst… you did stuff" : count === 0 ? "psst… be the first" : count < 3 ? "psst… add a win" : "more flags, please";
  const pill = home ? "Free · no sign-up" : count === 0 ? "No flags yet" : `${count} ${count === 1 ? "flag" : "flags"} · sealed`;

  return (
    <div style={{ width: OG_SIZE.width, height: OG_SIZE.height, display: "flex", background: "#FFF8F4", padding: 28, fontFamily: "Nunito, Noto Sans Tamil" }}>
      <div style={{ flex: 1, display: "flex", alignItems: "center", border: "8px solid #3B2621", borderRadius: 40, padding: "0 56px 0 64px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 640 }}>
          <div style={{ display: "flex", alignItems: "center", fontWeight: 800, fontSize: 30, color: "#3B2621", marginBottom: 22 }}>
            <div style={{ display: "flex", width: 22, height: 22, borderRadius: 999, background: "#C8243F", border: "4px solid #3B2621", marginRight: 12 }} />
            WinCake
          </div>
          <div style={{ display: "flex", fontFamily: "Fraunces, Noto Sans Tamil", fontWeight: 800, fontSize: 68, lineHeight: 1.04, color: "#3B2621" }}>{title}</div>
          <div style={{ display: "flex", fontFamily: "Fraunces", fontWeight: 800, fontSize: 68, lineHeight: 1.04, color: "#C8243F", marginTop: 12 }}>{answer}</div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, marginTop: 28, color: "#3B2621" }}>{sub}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 380 }}>
          <div style={{ display: "flex", background: "#fff", border: "5px solid #3B2621", borderRadius: 999, padding: "10px 28px", fontSize: 28, fontWeight: 800, color: "#3B2621", boxShadow: "6px 6px 0 #3B2621" }}>{bubble}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={svgDataUri(crumbSvg(mood, 330, cherry))} width={330} height={330} alt="" style={{ marginTop: 6 }} />
          <div style={{ display: "flex", background: "#F6E9E1", border: "4px solid #3B2621", borderRadius: 14, padding: "6px 20px", fontSize: 26, fontWeight: 800, color: "#3B2621" }}>{pill}</div>
        </div>
      </div>
    </div>
  );
}
