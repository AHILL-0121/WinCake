import { cakeBox, cakeMarkup } from "@/lib/art";
import { layersFor } from "@/lib/config";

export function CakeArt({ count, style, width = 200 }: { count: number; style: string; width?: number }) {
  const b = cakeBox(count);
  return (
    <svg
      width={width}
      height={Math.round((width * b.h) / b.w)}
      viewBox={`0 ${b.y} ${b.w} ${b.h}`}
      role="img"
      aria-label={`Cake with ${layersFor(count)} layers and ${count} ${count === 1 ? "flag" : "flags"}`}
      dangerouslySetInnerHTML={{ __html: cakeMarkup(count, style) }} // trusted static markup
    />
  );
}
