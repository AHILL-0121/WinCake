"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "./Brand";
import { Crumb, useCrumbAction } from "./Crumb";
import { api, type ApiFailure } from "@/lib/client";
import { DEFAULT_TZ, STYLES } from "@/lib/config";

const STYLE_LABEL: Record<string, string> = { cherry: "Cherry", pistachio: "Pistachio", cocoa: "Cocoa", vanilla: "Vanilla" };
const STYLE_COLOR: Record<string, string> = { cherry: "#C8243F", pistachio: "#5E8C4A", cocoa: "#6B4A3E", vanilla: "#FBE3D6" };

export function Landing() {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [style, setStyle] = useState<string>("cherry");
  const [ref, setRef] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [focus, setFocus] = useState(false);
  const [act, fire] = useCrumbAction();

  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("ref");
    if (r && /^[a-z0-9]{6,12}$/.test(r)) setRef(r);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nick.trim() || busy) return;
    setBusy(true);
    setErr(null);
    fire("backflip");
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ;
      const res = await api<{ slug: string; recoveryToken: string }>("/api/cakes", {
        method: "POST",
        body: JSON.stringify({ nickname: nick, style, timezone: tz, ref }),
      });
      localStorage.setItem(`wc_rec_${res.slug}`, res.recoveryToken);
      await new Promise((r) => setTimeout(r, 900)); // let Crumb finish the flip
      router.push(`/c/${res.slug}?new=1`);
    } catch (e) {
      setErr(e as ApiFailure);
      fire("flinch");
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 className="text-[38px]">
        You think you did nothing in 2026?
        <br />
        <span className="text-cherry">Your friends disagree.</span>
      </h1>
      <div className="flex flex-col items-center gap-1.5">
        <Crumb mood={busy ? "happy" : nick.trim() ? "curious" : "sleepy"} size={150} action={act} gaze={focus ? "down" : null} cherry={STYLE_COLOR[style]} />
        <span className="tag">{nick.trim() ? "Crumb is awake. Poke it." : "Crumb is asleep. Type a name."}</span>
      </div>
      <form onSubmit={submit} className="mt-auto flex flex-col gap-3">
        <div>
          <label className="label" htmlFor="nick">What do your friends call you?</label>
          <input id="nick" className="field" value={nick} onChange={(e) => { if (e.target.value.length > nick.length) fire("bounce"); setNick(e.target.value); }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} placeholder="Nickname" maxLength={30} autoComplete="off" />
        </div>
        <fieldset>
          <legend className="label">Frosting</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Frosting style">
            {STYLES.map((s) => (
              <button type="button" key={s} role="radio" aria-checked={style === s} className="chip flex items-center gap-2" aria-pressed={style === s} onClick={() => { setStyle(s); fire("yum"); }}>
                <i className="inline-block h-4 w-4 rounded-full border-2 border-current" style={{ background: STYLE_COLOR[s] }} />
                {STYLE_LABEL[s]}
              </button>
            ))}
          </div>
        </fieldset>
        {err && <p className="note note-err" role="alert">{err.message}</p>}
        <button className="btn" disabled={!nick.trim() || busy} onMouseEnter={() => nick.trim() && !busy && fire("wiggle")}>{busy ? "Baking…" : "Bake my cake"}</button>
        <p className="text-sm">No sign-up. Flags stay sealed until 1 January.</p>
      </form>
    </main>
  );
}
