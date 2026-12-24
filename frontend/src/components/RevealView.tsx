"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Brand } from "./Brand";
import { InvitePanel } from "./InvitePanel";
import { PreviewImage } from "./PreviewImage";
import { Crumb, useCrumbAction } from "./Crumb";
import { api, copyText, whatsappUrl, type ApiFailure, type CakeView } from "@/lib/client";
import { LIMITS } from "@/lib/config";
import { storyCaptions } from "@/lib/copy";

type Flag = { id: string; winText: string; senderName: string | null; pinned: boolean };

function blip() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.26);
  } catch {}
}

export function RevealView({ cake, refresh }: { cake: CakeView; refresh: () => Promise<void> }) {
  const reduce = useReducedMotion();
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [opened, setOpened] = useState(false);
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const [sound, setSound] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [cardV, setCardV] = useState(0);
  const [cardFailed, setCardFailed] = useState(false);
  const [layout, setLayout] = useState<"stack" | "quote" | "cake">("stack");
  const [format, setFormat] = useState<"story" | "square">("story");
  const [file, setFile] = useState<File | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [lang, setLang] = useState<"english" | "tanglish">("english");
  const [copied, setCopied] = useState(false);
  const [crumbAct, fire] = useCrumbAction();
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const load = useCallback(async () => {
    try {
      const r = await api<{ flags: Flag[] }>(`/api/cakes/${cake.slug}/flags`);
      setFlags(r.flags);
      setErr(null);
    } catch (e) {
      setErr(e as ApiFailure);
    }
  }, [cake.slug]);
  useEffect(() => { void load(); }, [load]);

  const pinned = flags?.filter((f) => f.pinned).length ?? 0;
  useEffect(() => { setCardV((v) => v + 1); }, [pinned]);
  useEffect(() => { setCardFailed(false); setShareNote(null); }, [pinned, layout, format]);

  const cardUrl = `/api/cakes/${cake.slug}/card?layout=${layout}&format=${format}&v=${cardV}`;

  // Fetch the image ahead of time: the browser only opens its share sheet straight from a tap,
  // so the file has to be ready before the button is pressed.
  useEffect(() => {
    if (pinned === 0) { setFile(null); return; }
    let dead = false;
    (async () => {
      try {
        const r = await fetch(cardUrl);
        if (!r.ok) throw new Error("card");
        const b = await r.blob();
        if (!dead) setFile(new File([b], `wincake-${cake.slug}-${format}.${b.type.includes("svg") ? "svg" : "png"}`, { type: b.type }));
      } catch {
        if (!dead) setFile(null);
      }
    })();
    return () => { dead = true; };
  }, [cardUrl, pinned, cake.slug, format]);

  const canShareFile = typeof navigator !== "undefined" && !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  async function act(f: Flag, action: "pin" | "unpin" | "remove" | "report") {
    setMsg(null);
    try {
      await api(`/api/flags/${f.id}`, { method: "PATCH", body: JSON.stringify({ action }) });
      fire(action === "pin" ? ((flags?.filter((x) => x.pinned).length ?? 0) + 1 >= LIMITS.maxPinned ? "cheer" : "yum") : action === "unpin" ? "tilt" : "shrug");
      await load();
      void refresh();
      if (action === "remove" || action === "report") setI((n) => Math.max(0, Math.min(n, (flags?.length ?? 1) - 2)));
    } catch (e) {
      setMsg((e as ApiFailure).message);
      fire("flinch");
    }
  }
  function go(n: number) {
    fire(n > i ? "tilt" : "nod");
    setI(n);
    if (soundRef.current) blip();
  }

  const link = typeof window !== "undefined" ? `${window.location.origin}/c/${cake.slug}` : "";
  const caps = storyCaptions(`${typeof window !== "undefined" ? window.location.origin : ""}/?ref=${cake.slug}`);

  async function shareCard() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: caps[lang] });
      fire("cheer");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setShareNote("Your browser couldn't open the share sheet. Download the card and post it from your gallery.");
    }
  }

  if (err && err.status !== 403) {
    return (
      <main className="shell">
        <Brand />
        <p className="note note-err" role="alert">{err.message}</p>
        <button className="btn mt-auto" onClick={load}>Try again</button>
      </main>
    );
  }
  if (!flags) {
    return <main className="shell" aria-busy="true"><Brand /><div className="flex flex-1 items-center justify-center"><Crumb mood="overjoyed" size={120} /></div></main>;
  }
  if (flags.length === 0) {
    return (
      <main className="shell">
        <Brand />
        <h1 className="text-[30px]">Your cake is open.</h1>
        <div className="flex justify-center"><Crumb mood="curious" size={140} /></div>
        <p>No flags are readable on this cake. Even so, you showed up for people this year. Bake a fresh one and ask again.</p>
        <Link href="/" className="btn mt-auto">Bake a new cake</Link>
      </main>
    );
  }

  if (!opened) {
    return (
      <main className="shell">
        <Brand />
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <Crumb mood="overjoyed" size={170} action={crumbAct} />
          <h1 className="text-[34px]">Happy new year, {cake.nickname}.</h1>
          <p>{flags.length} {flags.length === 1 ? "friend" : "friends"} saw something in you.</p>
        </div>
        <button className="btn" onClick={() => { fire("backflip"); if (soundRef.current) blip(); setTimeout(() => setOpened(true), reduce ? 0 : 950); }}>Open my cake</button>
      </main>
    );
  }

  const f = flags[Math.min(i, flags.length - 1)];
  const FlagBody = ({ fl }: { fl: Flag }) => (
    <div className="flagcard">
      <blockquote>&ldquo;{fl.winText}&rdquo;</blockquote>
      <cite className="text-sm font-extrabold not-italic">from {fl.senderName || "A friend"}</cite>
    </div>
  );

  return (
    <main className="shell">
      <div className="flex items-center justify-between gap-2">
        <span className="tag">{all ? `${flags.length} flags` : `Flag ${i + 1} of ${flags.length}`}</span>
        <div className="flex gap-2">
          <button className="chip" onClick={() => { setAll((a) => !a); fire("hop"); }}>{all ? "One at a time" : "Unwrap all"}</button>
          <button className="chip" aria-pressed={sound} aria-label="Sound" onClick={() => { setSound((s) => !s); fire("wink"); }}>{sound ? "Sound on" : "Sound off"}</button>
        </div>
      </div>

      {all || reduce ? (
        <ul className="flex list-none flex-col gap-3 p-0">
          {(all ? flags : [f]).map((fl) => (
            <li key={fl.id} className="flex flex-col gap-2"><FlagBody fl={fl} /><Picker fl={fl} act={act} /></li>
          ))}
        </ul>
      ) : (
        <>
          <div className="flex justify-center"><Crumb mood="overjoyed" size={80} action={crumbAct} /></div>
          <AnimatePresence mode="wait">
            <motion.div key={f.id} initial={{ opacity: 0, y: 24, rotate: -3 }} animate={{ opacity: 1, y: 0, rotate: -1.2 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3 }}>
              <FlagBody fl={f} />
            </motion.div>
          </AnimatePresence>
          <Picker fl={f} act={act} />
        </>
      )}

      {!all && reduce && (
        <div className="row"><button className="btn btn-alt btn-sm" disabled={i === 0} onClick={() => go(i - 1)}>Previous</button><button className="btn btn-sm" disabled={i >= flags.length - 1} onClick={() => go(i + 1)}>Next flag</button></div>
      )}
      {!all && !reduce && (
        <div className="row"><button className="btn btn-alt btn-sm" disabled={i === 0} onClick={() => go(i - 1)}>Previous</button><button className="btn" disabled={i >= flags.length - 1} onClick={() => go(i + 1)}>Next flag</button></div>
      )}
      {msg && <p className="note note-err" role="alert">{msg}</p>}

      <section aria-labelledby="story" className="mt-2 flex flex-col gap-3 border-t-[2.5px] border-cocoa pt-4">
        <h2 id="story" className="text-[22px]">Your share card <span className="tag align-middle">{pinned}/{LIMITS.maxPinned} picked</span></h2>
        {pinned === 0 ? (
          <p className="text-sm">Pick up to three wins with &ldquo;Add to my top three&rdquo; and your card appears here.</p>
        ) : (
          <>
            <div className="flex flex-col gap-2" role="group" aria-label="Card size">
              <div className="flex gap-2">
                <button className="chip" aria-pressed={format === "story"} onClick={() => setFormat("story")}>Story · 9:16</button>
                <button className="chip" aria-pressed={format === "square"} onClick={() => setFormat("square")}>Square · 1:1</button>
              </div>
              <p className="text-sm">{format === "story" ? "For Instagram Stories and WhatsApp Status." : "For WhatsApp chats and groups, and Instagram DMs."}</p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Card layout">
              <button className="chip" aria-pressed={layout === "stack"} onClick={() => setLayout("stack")}>Three cards</button>
              <button className="chip" aria-pressed={layout === "quote"} onClick={() => setLayout("quote")}>One big quote</button>
              <button className="chip" aria-pressed={layout === "cake"} onClick={() => setLayout("cake")}>Cake + wins</button>
            </div>
            {cardFailed ? (
              <p className="note note-err">The card didn&apos;t load. Try again in a moment.</p>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <PreviewImage src={cardUrl} alt={`Your share card, ${format === "story" ? "1080 by 1920" : "1080 by 1080"}`} format={format} onError={() => setCardFailed(true)} />
            )}
            {canShareFile ? (
              <>
                <button className="btn" onClick={shareCard}>{format === "story" ? "Share to Story or Status" : "Share to a chat"}</button>
                <p className="text-sm">{format === "story" ? "In the share sheet, choose Instagram then Stories, or WhatsApp then My status." : "In the share sheet, choose WhatsApp or Instagram."}</p>
              </>
            ) : (
              <p className="note text-sm">This browser can&apos;t share images straight to other apps. Download the card, or press and hold the image to save it, then post it from your gallery.</p>
            )}
            {shareNote && <p className="note note-err" role="alert">{shareNote}</p>}
            <a className={canShareFile ? "btn btn-alt" : "btn"} href={cardUrl} download={`wincake-${cake.slug}-${format}.png`}>Download card</a>
            <div className="flex gap-2" role="group" aria-label="Caption language">
              <button className="chip" aria-pressed={lang === "english"} onClick={() => setLang("english")}>English</button>
              <button className="chip" aria-pressed={lang === "tanglish"} onClick={() => setLang("tanglish")}>Tanglish</button>
            </div>
            <p className="note text-sm">{caps[lang]}</p>
            <div className="row">
              <button className="btn btn-alt btn-sm" onClick={async () => { if (await copyText(caps[lang])) { setCopied(true); setTimeout(() => setCopied(false), 1600); } }}>{copied ? "Copied" : "Copy caption"}</button>
              <a className="btn btn-alt btn-sm" href={whatsappUrl(caps[lang])} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            </div>
          </>
        )}
      </section>
      <InvitePanel slug={cake.slug} nickname={cake.nickname} count={cake.flagCount} variants={["bake"]} onShared={() => fire("cheer")} />
      <Link href="/" className="link text-center text-sm">Bake another cake</Link>
      <span className="sr-only">{link}</span>
    </main>
  );
}

function Picker({ fl, act }: { fl: Flag; act: (f: Flag, a: "pin" | "unpin" | "remove" | "report") => void }) {
  return (
    <div className="flex flex-col gap-2">
      <button className="btn btn-alt btn-sm justify-start" aria-pressed={fl.pinned} onClick={() => act(fl, fl.pinned ? "unpin" : "pin")}>
        <span className={`grid h-6 w-6 place-items-center rounded-md border-[2.5px] border-cocoa text-xs ${fl.pinned ? "bg-pistachio-ink text-white" : ""}`} aria-hidden="true">{fl.pinned ? "✓" : ""}</span>
        {fl.pinned ? "In my top three" : "Add to my top three"}
      </button>
      <div className="flex justify-end gap-4">
        <button className="link text-xs" onClick={() => act(fl, "remove")}>Hide</button>
        <button className="link text-xs" onClick={() => act(fl, "report")}>Report</button>
      </div>
    </div>
  );
}
