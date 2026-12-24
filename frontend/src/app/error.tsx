"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="shell">
      <h1 className="text-[34px]">The oven hiccuped.</h1>
      <p>That was on us. Nothing you typed is lost.</p>
      <button className="btn mt-auto" onClick={reset}>Try again</button>
    </main>
  );
}
