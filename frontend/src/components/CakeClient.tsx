"use client";

import Link from "next/link";
import { Brand } from "./Brand";
import { Crumb } from "./Crumb";
import { FriendView } from "./FriendView";
import { OwnerView } from "./OwnerView";
import { useCake } from "@/lib/client";

export function CakeClient({ slug }: { slug: string }) {
  const { data, error, refresh, serverNow } = useCake(slug);

  if (error?.status === 404) {
    return (
      <main className="shell">
        <Brand />
        <h1 className="text-[34px]">This cake isn&apos;t here.</h1>
        <div className="flex justify-center"><Crumb mood="sleepy" size={150} /></div>
        <p>It may have been deleted. No harm done.</p>
        <Link href="/" className="btn mt-auto">Bake a new cake</Link>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="shell" aria-busy="true">
        <Brand />
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <Crumb mood="sleepy" size={130} />
          <p className="font-bold">{error ? "Couldn't reach the oven." : "Warming the oven…"}</p>
          {error && <button className="btn btn-alt btn-sm" onClick={refresh}>Try again</button>}
        </div>
      </main>
    );
  }
  return data.isOwner ? (
    <OwnerView cake={data} refresh={refresh} serverNow={serverNow} />
  ) : (
    <FriendView cake={data} refresh={refresh} />
  );
}
