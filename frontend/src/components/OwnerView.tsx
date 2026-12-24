"use client";

import { useEffect, useRef, useState } from "react";
import { Brand } from "./Brand";
import { CakeArt } from "./CakeArt";
import { Crumb, useCrumbAction } from "./Crumb";
import { FROSTING } from "@/lib/art";
import { InvitePanel } from "./InvitePanel";
import { PreviewImage } from "./PreviewImage";
import { RevealView } from "./RevealView";
import { api, copyText, useTick, whatsappUrl, type CakeView } from "@/lib/client";
import { layersFor, moodFor, nextThreshold } from "@/lib/config";
import { inviteMessages } from "@/lib/copy";
import { formatCountdown } from "@/lib/time";

export function OwnerView({ cake, refresh, serverNow }: { cake: CakeView; refresh: () => Promise<void>; serverNow: () => number }) {
  useTick(1000);
  const [recovery, setRecovery] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [lang, setLang] = useState<"english" | "tanglish">("english");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pv, setPv] = useState(false);
  const [pLayout, setPLayout] = useState<"stack" | "quote" | "cake">("stack");
  const [pFormat, setPFormat] = useState<"story" | "square">("story");
  const [origin, setOrigin] = useState("");
  const [act, fire] = useCrumbAction();
  const prevCount = useRef(cake.flagCount);

  // A new flag arrived since the last refresh: Crumb celebrates.
  useEffect(() => {
    if (cake.flagCount > prevCount.current) fire("cheer");
    prevCount.current = cake.flagCount;
  }, [cake.flagCount, fire]);

  useEffect(() => {
    setOrigin(window.location.origin);
    setRecovery(localStorage.getItem(`wc_rec_${cake.slug}`));
  }, [cake.slug]);

  const link = `${origin}/c/${cake.slug}`;
  const recoveryLink = recovery ? `${origin}/recover#${cake.slug}.${recovery}` : null;
  const remaining = new Date(cake.revealAt).getTime() - serverNow();

  if (cake.closed || remaining <= 0) return <RevealView cake={cake} refresh={refresh} />;

  const count = cake.flagCount;
  const next = nextThreshold(count);
  const toNext = next === null ? null : next - count;
  const msgs = inviteMessages(cake.nickname, link, toNext);

  async function copy(key: string, text: string) {
    if (await copyText(text)) {
      setCopied(key);
      fire("wink");
      setTimeout(() => setCopied(null), 1800);
    }
  }
  async function share(text: string) {
    fire("hop");
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch {}
    }
    window.open(whatsappUrl(text), "_blank", "noopener");
  }
  async function del() {
    fire("dizzy");
    await api(`/api/cakes/${cake.slug}`, { method: "DELETE" });
    localStorage.removeItem(`wc_rec_${cake.slug}`);
    window.location.href = "/";
  }

  return (
    <main className="shell">
      <Brand><span className="tag ml-auto">Owner</span></Brand>
      <div className="flex items-center gap-3">
        <Crumb mood={moodFor(count, false)} size={96} action={act} cherry={FROSTING[cake.style] ?? "#C8243F"} />
        <div>
          <h1 className="text-[22px]">{layersFor(count) > 1 ? `Layer ${layersFor(count)} unlocked.` : "Your cake is baked."}</h1>
          <p className="text-sm">{toNext === null ? "Top layer reached. Keep them coming." : `${toNext} more ${toNext === 1 ? "flag" : "flags"} for the next layer.`}</p>
        </div>
      </div>
      <div className="flex justify-center"><CakeArt count={count} style={cake.style} width={150} /></div>
      <div className="row">
        <div className="stat"><b>{count}</b><span>Flags</span></div>
        <div className="stat"><b aria-label="Time to reveal">{formatCountdown(remaining)}</b><span>To reveal</span></div>
      </div>
      {count > 0 && <p className="note">You can see how many flags there are, never what they say. The words open on 1 Jan.</p>}
      {(cake.heldCount ?? 0) > 0 && (
        <p className="note">{cake.heldCount} {cake.heldCount === 1 ? "flag is" : "flags are"} being checked and stay hidden for now. They&apos;re still counted. Nothing is lost.</p>
      )}

      <div className="flex flex-col gap-2.5">
        <div className="flex gap-2" role="group" aria-label="Message language">
          <button className="chip" aria-pressed={lang === "english"} onClick={() => setLang("english")}>English</button>
          <button className="chip" aria-pressed={lang === "tanglish"} onClick={() => setLang("tanglish")}>Tanglish</button>
        </div>
        <button className="btn" onClick={() => share(msgs[lang])}>Share on WhatsApp</button>
        <div className="row">
          <button className="btn btn-alt btn-sm" onClick={() => copy("link", link)}>{copied === "link" ? "Copied" : "Copy link"}</button>
          <button className="btn btn-alt btn-sm" onClick={() => copy("ig", link)}>{copied === "ig" ? "Link copied" : "For Instagram"}</button>
        </div>
        {copied === "ig" && <p className="text-sm">Paste it in a story&apos;s link sticker.</p>}
        {toNext !== null && count > 0 && (
          <button className="btn btn-alt btn-sm" onClick={() => share(msgs.nudge)}>Nudge friends: {toNext} more for the next layer</button>
        )}
      </div>

      <InvitePanel slug={cake.slug} nickname={cake.nickname} count={count} variants={["ask", "tanglish", "bake"]} onShared={() => fire("cheer")} />

      <section className="flex flex-col gap-3" aria-label="Share card preview">
        <button className="btn btn-alt btn-sm" aria-expanded={pv} onClick={() => setPv((v) => !v)}>{pv ? "Hide result card preview" : "Preview your 1 Jan result card"}</button>
        {pv && (
          <>
            <div className="flex gap-2" role="group" aria-label="Card size">
              <button className="chip" aria-pressed={pFormat === "story"} onClick={() => setPFormat("story")}>Story · 9:16</button>
              <button className="chip" aria-pressed={pFormat === "square"} onClick={() => setPFormat("square")}>Square · 1:1</button>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Card layout">
              <button className="chip" aria-pressed={pLayout === "stack"} onClick={() => setPLayout("stack")}>Three cards</button>
              <button className="chip" aria-pressed={pLayout === "quote"} onClick={() => setPLayout("quote")}>One big quote</button>
              <button className="chip" aria-pressed={pLayout === "cake"} onClick={() => setPLayout("cake")}>Cake + wins</button>
            </div>
            <PreviewImage src={`/api/cakes/${cake.slug}/card?sample=1&layout=${pLayout}&format=${pFormat}&n=${count}`} alt="Sample share card with made-up wins" format={pFormat} />
            <p className="note text-sm">This is a sample with made-up wins. Your real card, with your friends&apos; words, unlocks at the reveal on 1 Jan, with Share and Download buttons for Instagram Stories and WhatsApp Status.</p>
          </>
        )}
      </section>

      {recoveryLink && (
        <div className="note">
          <b>Your recovery link.</b> Some in-app browsers forget you. Keep this somewhere private. Anyone with it can open your cake.
          <button className="link block" onClick={() => copy("rec", recoveryLink)}>{copied === "rec" ? "Copied" : "Copy recovery link"}</button>
        </div>
      )}

      <div className="mt-auto">
        {confirmDelete ? (
          <div className="note note-err">
            Delete this cake and every flag on it? This can&apos;t be undone.
            <div className="row mt-2">
              <button className="btn btn-sm" onClick={del}>Delete forever</button>
              <button className="btn btn-alt btn-sm" onClick={() => setConfirmDelete(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <button className="link text-sm" onClick={() => { setConfirmDelete(true); fire("flinch"); }}>Delete this cake</button>
        )}
      </div>
    </main>
  );
}
