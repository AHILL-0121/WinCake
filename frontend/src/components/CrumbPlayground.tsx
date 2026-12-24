"use client";

import { Crumb, useCrumbAction, type CrumbActionName } from "./Crumb";
import type { MascotMood } from "@/lib/config";
import { useState } from "react";

const ACTIONS: CrumbActionName[] = ["hop", "bounce", "nod", "wiggle", "tilt", "spin", "backflip", "flinch", "shrug", "cheer", "yum", "wink", "dizzy", "cherrypop", "tongue", "wow", "wake", "poke"];
const MOODS: MascotMood[] = ["sleepy", "curious", "happy", "overjoyed"];

export function CrumbPlayground() {
  const [act, fire] = useCrumbAction();
  const [mood, setMood] = useState<MascotMood>("happy");
  return (
    <main className="shell">
      <h1 className="text-[30px]">Crumb playground</h1>
      <p className="text-sm">Dev only. Move the cursor (eyes follow), tap Crumb to poke it, or fire any reaction.</p>
      <div className="flex justify-center py-6" data-testid="stage"><Crumb mood={mood} size={200} action={act} /></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Mood">
        {MOODS.map((m) => <button key={m} className="chip" aria-pressed={mood === m} onClick={() => setMood(m)}>{m}</button>)}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Reactions">
        {ACTIONS.map((a) => <button key={a} className="chip" data-action={a} onClick={() => fire(a)}>{a}</button>)}
      </div>
    </main>
  );
}
