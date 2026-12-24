"use client";

import { useEffect, useState } from "react";
import { copyText, whatsappUrl } from "@/lib/client";
import { nextThreshold } from "@/lib/config";
import { inviteMessages } from "@/lib/copy";
import { PreviewImage } from "./PreviewImage";

type Variant = "ask" | "tanglish" | "bake";
const LABEL: Record<Variant, string> = { ask: "Tell me a win", tanglish: "Tanglish", bake: "Bake yours too" };

/**
 * Promo / invite image for Instagram Stories, WhatsApp Status and chats.
 * Shows the nickname and the flag COUNT only, so it is safe to share before the reveal.
 */
export function InvitePanel({ slug, nickname, count, variants, onShared }: { slug: string; nickname: string; count: number; variants: Variant[]; onShared?: () => void }) {
  const [variant, setVariant] = useState<Variant>(variants[0]);
  const [format, setFormat] = useState<"story" | "square">("story");
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => setOrigin(window.location.origin), []);

  const url = `/api/cakes/${slug}/invite?variant=${variant}&format=${format}&n=${count}`;
  const link = variant === "bake" ? `${origin}/?ref=${slug}` : `${origin}/c/${slug}`;
  const next = nextThreshold(count);
  const msgs = inviteMessages(nickname, link, next === null ? null : next - count);
  const caption = variant === "ask" ? msgs.english : variant === "tanglish" ? msgs.tanglish : `I baked mine. Bake yours too: ${link}`;

  // Fetch the image ahead of time: browsers only open the share sheet straight from a tap.
  useEffect(() => {
    setFailed(false);
    setNote(null);
    let dead = false;
    (async () => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error("invite");
        const b = await r.blob();
        if (!dead) setFile(new File([b], `wincake-invite-${variant}-${format}.png`, { type: b.type || "image/png" }));
      } catch {
        if (!dead) { setFile(null); setFailed(true); }
      }
    })();
    return () => { dead = true; };
  }, [url, variant, format]);

  const canShare = !!file && typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: caption });
      onShared?.();
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Your browser couldn't open the share sheet. Download the image and post it from your gallery.");
    }
  }
  async function copy(key: string, text: string) {
    if (await copyText(text)) { setCopied(key); setTimeout(() => setCopied(null), 1600); }
  }

  return (
    <section className="flex flex-col gap-3 border-t-[2.5px] border-cocoa pt-4" aria-labelledby={`invite-${slug}`}>
      <h2 id={`invite-${slug}`} className="text-[22px]">Share an invite image</h2>
      <p className="text-sm">Post it to your Instagram Story or WhatsApp Status so friends add flags, or so they bake their own.</p>
      {variants.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Invite message">
          {variants.map((v) => <button key={v} className="chip" aria-pressed={variant === v} onClick={() => setVariant(v)}>{LABEL[v]}</button>)}
        </div>
      )}
      <div className="flex gap-2" role="group" aria-label="Image size">
        <button className="chip" aria-pressed={format === "story"} onClick={() => setFormat("story")}>Story / Status · 9:16</button>
        <button className="chip" aria-pressed={format === "square"} onClick={() => setFormat("square")}>Chat · 1:1</button>
      </div>
      {failed ? (
        <p className="note note-err">The image didn&apos;t load. Try again in a moment.</p>
      ) : (
        <PreviewImage src={url} alt={`Invite card: ${LABEL[variant]}`} format={format} onError={() => setFailed(true)} />
      )}
      {canShare ? (
        <>
          <button className="btn" onClick={share}>{format === "story" ? "Share to Story or Status" : "Share to a chat"}</button>
          <p className="text-sm">{format === "story" ? "In the share sheet, choose Instagram then Stories, or WhatsApp then My status." : "In the share sheet, choose WhatsApp or Instagram."}</p>
        </>
      ) : (
        <p className="note text-sm">This browser can&apos;t share images straight to other apps. Download the image, or press and hold it to save, then post it from your gallery.</p>
      )}
      {note && <p className="note note-err" role="alert">{note}</p>}
      <a className={canShare ? "btn btn-alt" : "btn"} href={url} download={`wincake-invite-${variant}-${format}.png`}>Download image</a>
      <div className="row">
        <button className="btn btn-alt btn-sm" onClick={() => copy("link", link)}>{copied === "link" ? "Link copied" : "Copy link"}</button>
        <button className="btn btn-alt btn-sm" onClick={() => copy("cap", caption)}>{copied === "cap" ? "Copied" : "Copy caption"}</button>
      </div>
      <p className="text-sm"><b>Instagram:</b> add a Link sticker to your Story and paste the link. <b>WhatsApp Status:</b> paste the caption, and the link is tappable.</p>
      <a className="btn btn-alt btn-sm" href={whatsappUrl(caption)} target="_blank" rel="noopener noreferrer">Send on WhatsApp instead</a>
    </section>
  );
}
