"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Share-card image with a skeleton while it renders (the server draws it on demand, so it can take a second or two).
 * The box keeps the final aspect ratio, so nothing jumps when the picture arrives.
 */
export function PreviewImage({ src, alt, format, onError }: { src: string; alt: string; format: "story" | "square"; onError?: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // A cached image can finish before React attaches onLoad.
    setLoaded(!!ref.current?.complete && (ref.current?.naturalWidth ?? 0) > 0);
  }, [src]);

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border-[2.5px] border-cocoa"
      style={{ aspectRatio: format === "story" ? "9 / 16" : "1 / 1", maxHeight: format === "story" ? "min(78dvh, 640px)" : undefined, margin: "0 auto" }}
      aria-busy={!loaded}
    >
      {!loaded && (
        <div className="skeleton absolute inset-0" role="status" aria-label="Baking your image">
          <div className="skeleton-cake" aria-hidden="true">
            <span className="skeleton-cherry" />
            <span className="skeleton-top" />
            <span className="skeleton-base" />
          </div>
          <span className="skeleton-line" style={{ width: "62%" }} aria-hidden="true" />
          <span className="skeleton-line" style={{ width: "40%" }} aria-hidden="true" />
          <span className="sr-only">Baking your image…</span>
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        key={src}
        src={src}
        alt={alt}
        className="block h-full w-full object-contain transition-opacity duration-300"
        style={{ opacity: loaded ? 1 : 0 }}
        onLoad={() => setLoaded(true)}
        onError={onError}
      />
    </div>
  );
}
