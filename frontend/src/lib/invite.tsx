import { cakeBox, cakeSvg, crumbSvg, FROSTING, svgDataUri } from "./art";
import { CARD_SIZE, THEMES, type Format } from "./card";
import { moodFor } from "./config";

/**
 * Invite / promo card the owner shares NOW (Story, Status, chats) so friends add flags,
 * and so people bake their own. It carries only the nickname and the flag COUNT, never any flag text.
 */
export const INVITE_VARIANTS = ["ask", "tanglish", "bake"] as const;
export type InviteVariant = (typeof INVITE_VARIANTS)[number];

const px = <T,>(story: T, square: T, f: Format): T => (f === "story" ? story : square);

const COPY: Record<InviteVariant, { top: string; accent: string; sub: string; cta: string }> = {
  ask: {
    top: "Tell me one win",
    accent: "you saw in me.",
    sub: "I think I did nothing in 2026. Your answer stays sealed until 1 Jan. Even I can't peek.",
    cta: "Add yours",
  },
  tanglish: {
    top: "2026-la naan enna pannen?",
    accent: "Nee sollu da.",
    sub: "Oru win-a flag-aa podu. 1 Jan varaikum sealed. Naan kooda paaka mudiyaadhu.",
    cta: "Inga podu",
  },
  bake: {
    top: "I baked mine.",
    accent: "Bake yours too.",
    sub: "Your friends saw wins you missed. Find out on 1 Jan. Free, no sign-up.",
    cta: "Bake yours",
  },
};

export type InviteInput = { nickname: string; slug: string; style: string; host: string; count: number; variant: InviteVariant; format: Format };

export function buildInvite(c: InviteInput) {
  const t = THEMES[c.style] ?? THEMES.cherry;
  const f = c.format;
  const { width, height } = CARD_SIZE[f];
  const copy = COPY[c.variant];
  const frost = FROSTING[c.style] ?? FROSTING.cherry;
  const cherry = c.style === "vanilla" ? "#C8243F" : frost;
  const mood = moodFor(c.count, false);
  const padTop = px(250, 60, f);
  const padBottom = px(340, 120, f);

  // The promo variant shows a well-loved cake, since it invites people to bake their own.
  const shown = c.variant === "bake" ? Math.max(c.count, 9) : c.count;
  const box = cakeBox(shown);
  // Cap the cake's height so a tall cake never pushes the text off the canvas.
  const maxCakeH = px(430, 270, f);
  const cakeW = Math.min(px(520, 360, f), Math.round((maxCakeH * box.w) / box.h));
  const crumbSize = px(320, 210, f);

  const plate = (child: React.ReactNode, pad: number) =>
    t.plate ? <div style={{ display: "flex", background: "#FFF8F4", borderRadius: 40, padding: pad }}>{child}</div> : child;

  const link = c.variant === "bake" ? c.host : `${c.host}/c/${c.slug}`;

  return (
    <div style={{ width, height, display: "flex", background: t.bg, padding: 24 }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", border: `8px solid ${t.plate ? t.border : t.ink}`, borderRadius: 48, padding: `${padTop}px 56px ${padBottom}px`, position: "relative" }}>
        <div style={{ display: "flex", fontFamily: "Nunito, Noto Sans Tamil", fontSize: px(34, 26, f), fontWeight: 800, letterSpacing: 4, textTransform: "uppercase", color: t.ink, textAlign: "center" }}>
          {c.variant === "bake" ? "WinCake" : `${c.nickname}'s cake`}
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", marginTop: px(30, 12, f) }}>
          {plate(
            // eslint-disable-next-line @next/next/no-img-element
            <img src={svgDataUri(crumbSvg(mood, crumbSize, cherry))} width={crumbSize} height={crumbSize} alt="" />,
            14,
          )}
          <div style={{ display: "flex", marginLeft: px(10, 6, f) }}>
            {plate(
              // eslint-disable-next-line @next/next/no-img-element
              <img src={svgDataUri(cakeSvg(shown, c.style, cakeW))} width={cakeW} height={Math.round((cakeW * box.h) / box.w)} alt="" />,
              18,
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: px(40, 20, f) }}>
          <div style={{ display: "flex", fontFamily: "Fraunces, Noto Sans Tamil", fontWeight: 800, fontSize: px(c.variant === "tanglish" ? 92 : 112, c.variant === "tanglish" ? 62 : 84, f), lineHeight: 1.04, color: t.ink, textAlign: "center", justifyContent: "center" }}>{copy.top}</div>
          <div style={{ display: "flex", fontFamily: "Fraunces, Noto Sans Tamil", fontWeight: 800, fontSize: px(c.variant === "tanglish" ? 92 : 112, c.variant === "tanglish" ? 62 : 84, f), lineHeight: 1.04, color: t.accent, textAlign: "center", justifyContent: "center", marginTop: 6 }}>{copy.accent}</div>
        </div>

        <div style={{ display: "flex", fontFamily: "Nunito, Noto Sans Tamil", fontWeight: 700, fontSize: px(40, 31, f), lineHeight: 1.25, color: t.ink, textAlign: "center", justifyContent: "center", marginTop: px(28, 14, f), maxWidth: px(860, 800, f) }}>{copy.sub}</div>

        {c.count > 0 && c.variant !== "bake" && (
          <div style={{ display: "flex", marginTop: px(26, 10, f), background: t.card, border: `5px solid ${t.border}`, borderRadius: 999, padding: px("8px 28px", "5px 20px", f), fontFamily: "Nunito", fontWeight: 800, fontSize: px(36, 28, f), color: t.by, boxShadow: `5px 5px 0 ${t.shadow}` }}>
            {`${c.count} ${c.count === 1 ? "flag" : "flags"} already`}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: px(40, 16, f), background: t.accent, color: t.plate ? "#3B2621" : "#FFF8F4", border: `6px solid ${t.plate ? t.border : t.ink}`, borderRadius: 24, padding: px("20px 44px", "10px 30px", f), boxShadow: `7px 7px 0 ${t.shadow}`, fontFamily: "Nunito, Noto Sans Tamil", fontWeight: 800 }}>
          <div style={{ display: "flex", fontSize: px(50, 34, f) }}>{copy.cta}</div>
          <div style={{ display: "flex", fontSize: px(38, 27, f), marginTop: 4 }}>{link}</div>
        </div>
      </div>
    </div>
  );
}
