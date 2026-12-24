"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { Crumb } from "@/components/Crumb";
import { api, type ApiFailure } from "@/lib/client";

export default function Recover() {
  const router = useRouter();
  const [pair, setPair] = useState<{ slug: string; token: string } | null>(null);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const [slug, token] = window.location.hash.slice(1).split(".");
    if (slug && token) setPair({ slug, token });
  }, []);

  async function go() {
    if (!pair) return;
    setBusy(true);
    setErr(null);
    try {
      await api("/api/cakes/recover", { method: "POST", body: JSON.stringify(pair) });
      history.replaceState(null, "", "/recover");
      router.push(`/c/${pair.slug}`);
    } catch (e) {
      setErr(e as ApiFailure);
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Brand />
      <h1 className="text-[34px]">Welcome back to your cake.</h1>
      <div className="flex justify-center"><Crumb mood="curious" size={130} /></div>
      {pair ? (
        <p>Some in-app browsers forget who you are. One tap and this browser remembers you again.</p>
      ) : (
        <p className="note note-err">This link is missing its secret part. Open the full recovery link you saved.</p>
      )}
      {err && <p className="note note-err" role="alert">{err.message}</p>}
      <button className="btn mt-auto" disabled={!pair || busy} onClick={go}>{busy ? "Opening…" : "Open my cake"}</button>
    </main>
  );
}
