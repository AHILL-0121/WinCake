import { cakeBox, cakeSvg, crumbSvg, FROSTING, svgDataUri } from "./art";

/** Share-card designs. Rendered by next/og (satori): every container needs display:flex. */

export const LAYOUTS = ["stack", "quote", "cake"] as const;
export const FORMATS = ["story", "square"] as const;
export type Layout = (typeof LAYOUTS)[number];
export type Format = (typeof FORMATS)[number];

export const CARD_SIZE: Record<Format, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 }, // Instagram Story, WhatsApp Status
  square: { width: 1080, height: 1080 }, // WhatsApp chats and groups, Instagram DMs
};

type Theme = { bg: string; ink: string; accent: string; card: string; cardInk: string; by: string; border: string; shadow: string; frost: string; plate: boolean };

/** One theme per frosting, so the card matches the owner's cake. */
export const THEMES: Record<string, Theme> = {
  cherry: { bg: "#FFF8F4", ink: "#3B2621", accent: "#C8243F", card: "#FFFFFF", cardInk: "#3B2621", by: "#43692F", border: "#3B2621", shadow: "#3B2621", frost: "#C8243F", plate: false },
  pistachio: { bg: "#EAF2E3", ink: "#3B2621", accent: "#43692F", card: "#FFFFFF", cardInk: "#3B2621", by: "#43692F", border: "#3B2621", shadow: "#3B2621", frost: "#5E8C4A", plate: false },
  vanilla: { bg: "#FBE3D6", ink: "#3B2621", accent: "#C8243F", card: "#FFF8F4", cardInk: "#3B2621", by: "#43692F", border: "#3B2621", shadow: "#3B2621", frost: "#C8243F", plate: false },
  // Dark card: the mascot and cake have cocoa outlines, so they sit on a cream plate to stay visible.
  cocoa: { bg: "#3B2621", ink: "#FFF8F4", accent: "#E7B98E", card: "#FFF8F4", cardInk: "#3B2621", by: "#43692F", border: "#E7B98E", shadow: "#E7B98E", frost: "#C8243F", plate: true },
};

export type Win = { text: string; by: string };
export type CardInput = { nickname: string; slug: string; style: string; host: string; wins: Win[]; friends: number; layout: Layout; format: Format; sample?: boolean };

const px = <T,>(story: T, square: T, f: Format): T => (f === "story" ? story : square);

export function buildCard(c: CardInput) {
  const t = THEMES[c.style] ?? THEMES.cherry;
  const f = c.format;
  const { width, height } = CARD_SIZE[f];
  const frost = FROSTING[c.style] ?? FROSTING.cherry;
  const cherry = c.style === "vanilla" ? "#C8243F" : frost;

  const padTop = px(250, 64, f);
  const padBottom = px(340, 120, f); // story keeps clear of Instagram's reply bar and WhatsApp's caption
  const mascot = (size: number) => {
    const img = (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={svgDataUri(crumbSvg("overjoyed", size, cherry))} width={size} height={size} alt="" />
    );
    return t.plate ? (
      <div style={{ display: "flex", background: "#FFF8F4", borderRadius: 999, padding: 14 }}>{img}</div>
    ) : (
      img
    );
  };

  const header = (text: string) => (
    <div style={{ display: "flex", fontFamily: "Nunito, Noto Sans Tamil", fontSize: px(34, 26, f), fontWeight: 800, letterSpacing: 4, textTransform: "uppercase", color: t.ink, textAlign: "center" }}>
      {text}
    </div>
  );
  const headline = (text: string, size = px(104, 74, f)) => (
    <div style={{ display: "flex", fontFamily: "Fraunces, Noto Sans Tamil", fontWeight: 800, fontSize: size, lineHeight: 1.02, color: t.accent, textAlign: "center", justifyContent: "center" }}>{text}</div>
  );
  const winCard = (w: Win, i: number, fs: number, pad: string) => (
    <div key={i} style={{ display: "flex", flexDirection: "column", background: t.card, border: `6px solid ${t.border}`, borderRadius: 28, padding: pad, boxShadow: `8px 8px 0 ${t.shadow}` }}>
      <div style={{ display: "flex", fontFamily: "Nunito, Noto Sans Tamil", fontSize: fs, fontWeight: 700, lineHeight: 1.2, color: t.cardInk }}>{`"${w.text}"`}</div>
      <div style={{ display: "flex", fontFamily: "Nunito, Noto Sans Tamil", fontSize: Math.round(fs * 0.66), fontWeight: 800, color: t.by, marginTop: 12 }}>{`from ${w.by}`}</div>
    </div>
  );
  const link = `${c.host}/c/${c.slug}`;
  // Long wins would push the cards into the footer, so shrink the type as the text gets longer.
  const total = c.wins.reduce((n, w) => n + [...w.text].length, 0);
  const k = total <= 170 ? 1 : total <= 260 ? 0.88 : f === "story" ? 0.76 : 0.8;
  const s = (n: number) => Math.round(n * k);

  let body: React.ReactNode;

  if (c.layout === "quote") {
    const [first, ...rest] = c.wins;
    body = (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
        {mascot(s(px(220, 130, f)))}
        {header(`${c.nickname} thought 2026 was small`)}
        <div style={{ display: "flex", fontFamily: "Fraunces, Noto Sans Tamil", fontWeight: 800, fontSize: s(px(88, 62, f)), lineHeight: 1.08, color: t.ink, textAlign: "center", justifyContent: "center", marginTop: px(40, 16, f) }}>
          {`\u201C${first.text}\u201D`}
        </div>
        <div style={{ display: "flex", fontFamily: "Nunito, Noto Sans Tamil", fontWeight: 800, fontSize: px(44, 32, f), color: t.accent, marginTop: px(20, 10, f) }}>{`from ${first.by}`}</div>
        {rest.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: px(28, 16, f), marginTop: px(70, 30, f) }}>
            {rest.map((w, i) => winCard(w, i, s(px(38, 31, f)), px("26px 32px", "14px 24px", f)))}
          </div>
        )}
      </div>
    );
  } else if (c.layout === "cake") {
    const cw = s(px(420, 300, f));
    const box = cakeBox(c.friends);
    const cakeImg = (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={svgDataUri(cakeSvg(c.friends, c.style, cw))} width={cw} height={Math.round((cw * box.h) / box.w)} alt="" />
    );
    body = (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
        {header(`${c.nickname}'s cake`)}
        <div style={{ display: "flex", background: t.plate ? "#FFF8F4" : "transparent", borderRadius: 40, padding: t.plate ? 24 : 0, marginTop: px(20, 6, f) }}>{cakeImg}</div>
        {headline(`${c.friends} ${c.friends === 1 ? "friend" : "friends"} saw wins in ${c.nickname}.`, s(px(88, 58, f)))}
        <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: px(26, 14, f), marginTop: px(40, 18, f) }}>
          {c.wins.map((w, i) => winCard(w, i, s(px(40, 31, f)), px("22px 32px", "11px 24px", f)))}
        </div>
      </div>
    );
  } else {
    body = (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
        {header(`${c.nickname} thought 2026 was small`)}
        <div style={{ display: "flex", marginTop: px(28, 6, f) }}>{mascot(s(px(300, 165, f)))}</div>
        {headline("Their friends disagreed.", s(px(104, 74, f)))}
        <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: px(56, 22, f), gap: px(30, 14, f) }}>
          {c.wins.map((w, i) => winCard(w, i, s(px(46, 35, f)), px("30px 36px", "14px 26px", f)))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ width, height, display: "flex", background: t.bg, padding: 24 }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", border: `8px solid ${t.plate ? t.border : t.ink}`, borderRadius: 48, padding: `${padTop}px 64px ${padBottom}px`, position: "relative" }}>
        {body}
        {c.sample && (
          <div style={{ display: "flex", position: "absolute", top: px(150, 30, f), right: 40, transform: "rotate(8deg)", background: t.accent, color: t.plate ? "#3B2621" : "#FFF8F4", border: `5px solid ${t.plate ? t.border : t.ink}`, borderRadius: 16, padding: "8px 22px", fontFamily: "Nunito", fontWeight: 800, fontSize: px(40, 30, f), letterSpacing: 4 }}>SAMPLE</div>
        )}
        <div style={{ display: "flex", position: "absolute", bottom: px(130, 34, f), fontFamily: "Nunito", fontWeight: 800, fontSize: px(36, 28, f), color: t.ink }}>{link}</div>
      </div>
    </div>
  );
}
