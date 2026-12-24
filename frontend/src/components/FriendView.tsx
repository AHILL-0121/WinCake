"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Brand } from "./Brand";
import { CakeArt } from "./CakeArt";
import { Crumb, useCrumbAction } from "./Crumb";
import { FROSTING } from "@/lib/art";
import { api, type ApiFailure, type CakeView } from "@/lib/client";
import { LIMITS, moodFor } from "@/lib/config";
import { STARTERS } from "@/lib/copy";

function Cheering({ cherry }: { cherry: string }) {
  const [a, fire] = useCrumbAction();
  useEffect(() => {
    const t = setTimeout(() => fire("cheer"), 350);
    return () => clearTimeout(t);
  }, [fire]);
  return <Crumb mood="overjoyed" size={96} action={a} cherry={cherry} />;
}

export function FriendView({ cake, refresh }: { cake: CakeView; refresh: () => Promise<void> }) {
  const reduce = useReducedMotion();
  const draftKey = `wc_draft_${cake.slug}`;
  const [win, setWin] = useState("");
  const [from, setFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [sent, setSent] = useState(false);
  const [left, setLeft] = useState(cake.flagsLeft);
  const [typing, setTyping] = useState(false);
  const [act, fire] = useCrumbAction();
  const cherry = FROSTING[cake.style] ?? "#C8243F";
  const wowed = useRef(false);

  // Keep the typed text if the page reloads or the network drops.
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
      if (d) { setWin(d.win ?? ""); setFrom(d.from ?? ""); }
    } catch {}
  }, [draftKey]);
  useEffect(() => {
    if (win || from) localStorage.setItem(draftKey, JSON.stringify({ win, from }));
  }, [win, from, draftKey]);
  useEffect(() => setLeft(cake.flagsLeft), [cake.flagsLeft]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!win.trim() || busy) return;
    setBusy(true);
    setErr(null);
    fire("wiggle");
    try {
      const r = await api<{ flagsLeft: number }>(`/api/cakes/${cake.slug}/flags`, {
        method: "POST",
        body: JSON.stringify({ winText: win, senderName: from }),
      });
      localStorage.removeItem(draftKey);
      setWin("");
      setLeft(r.flagsLeft);
      setSent(true);
      void refresh();
    } catch (e) {
      setErr(e as ApiFailure);
      fire("flinch");
    } finally {
      setBusy(false);
    }
  }

  const count = cake.flagCount + (sent ? 0 : 0);
  const mood = moodFor(count, cake.closed);

  if (cake.closed) {
    return (
      <main className="shell">
        <Brand />
        <h1 className="text-[30px]">{cake.nickname}&apos;s cake has been opened.</h1>
        <div className="flex flex-col items-center gap-2">
          <Crumb mood="overjoyed" size={140} />
          <span className="tag">{cake.flagCount} {cake.flagCount === 1 ? "flag" : "flags"} were planted</span>
        </div>
        <p>New flags can&apos;t be added now. Your year had wins too. Ask your friends what they saw.</p>
        <Link href={`/?ref=${cake.slug}`} className="btn btn-green mt-auto">Bake your own cake</Link>
      </main>
    );
  }

  if (sent) {
    return (
      <main className="shell">
        <Brand />
        <h1 className="text-[30px]">Flag planted. {cake.nickname} will read it on 1 Jan.</h1>
        <div className="flex justify-center">
          <motion.div
            initial={reduce ? false : { y: -60, rotate: -10, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
          >
            <CakeArt count={cake.flagCount} style={cake.style} width={190} />
          </motion.div>
        </div>
        <div className="flex justify-center"><Cheering cherry={cherry} /></div>
        <p className="note">Your year probably felt small too. Ask your friends what they saw in you.</p>
        <div className="mt-auto flex flex-col gap-3">
          <Link href={`/?ref=${cake.slug}`} className="btn btn-green">Bake your own cake</Link>
          {left > 0 && <button className="btn btn-alt btn-sm" onClick={() => setSent(false)}>Add another flag ({left} left)</button>}
        </div>
      </main>
    );
  }

  const atLimit = left <= 0 || err?.code === "DEVICE_LIMIT";

  return (
    <main className="shell">
      <Brand />
      <h1 className="text-[28px]">{cake.nickname}&apos;s year looks small to {cake.nickname}.</h1>
      <div className="flex flex-col items-center gap-1.5">
        <AnimatePresence mode="wait">
          <motion.div key={cake.flagCount} initial={reduce ? false : { scale: 0.94 }} animate={{ scale: 1 }} transition={{ duration: 0.25 }}>
            <CakeArt count={cake.flagCount} style={cake.style} width={170} />
          </motion.div>
        </AnimatePresence>
        <div className="flex items-center gap-2">
          <Crumb mood={mood} size={72} action={act} gaze={typing ? "down" : null} cherry={cherry} />
          <span className="tag" aria-live="polite">
            {cake.flagCount === 0 ? "No flags yet. Be the first" : `${cake.flagCount} ${cake.flagCount === 1 ? "flag" : "flags"} · sealed until 1 Jan`}
          </span>
        </div>
      </div>

      {atLimit ? (
        <>
          <p className="note">You&apos;ve added {LIMITS.perDevicePerCake} flags here. That&apos;s the limit, so every friend gets a turn. Thank you.</p>
          <Link href={`/?ref=${cake.slug}`} className="btn btn-green mt-auto">Bake your own cake</Link>
        </>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-2.5">
          <div>
            <label className="label" htmlFor="win">Name one win you saw in {cake.nickname}</label>
            <textarea id="win" className="field" maxLength={LIMITS.winTextMax} value={win} onChange={(e) => { const v = e.target.value; if (v.length > win.length) fire("bounce"); if (v.length >= 100 && !wowed.current) { wowed.current = true; fire("wow"); } if (v.length < 100) wowed.current = false; setWin(v); }} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} placeholder="Helped me pass DBMS when I had given up" />
            <div className="hint"><span>Be specific. Specific hits harder.</span><span aria-live="off">{win.length}/{LIMITS.winTextMax}</span></div>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Starter prompts">
            {STARTERS.map((s) => (
              <button type="button" key={s} className="chip" aria-pressed={win === s} onClick={() => { setWin((w) => (w.trim() ? w : s)); fire("nod"); }}>{s.trim()}…</button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="from">Your name (optional)</label>
            <input id="from" className="field" value={from} onChange={(e) => setFrom(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={LIMITS.senderMax} placeholder="Anonymous is fine" autoComplete="off" />
          </div>
          {err && (
            <div className="note note-err" role="alert">
              {err.message}
              {(err.offline || err.status >= 500) && <button type="submit" className="link ml-2">Retry</button>}
              {err.code === "CLOSED" && <button type="button" className="link ml-2" onClick={() => void refresh()}>See result</button>}
            </div>
          )}
          <button className="btn" disabled={!win.trim() || busy}>{busy ? "Dropping…" : "Drop the flag"}</button>
        </form>
      )}
      <p className="text-center text-xs"><Link href="/privacy" className="underline">Privacy and terms</Link></p>
    </main>
  );
}
