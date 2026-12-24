import Link from "next/link";

export function Brand({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 font-heading text-[18px] font-extrabold">
      <Link href="/" className="flex items-center gap-2 no-underline">
        <i className="inline-block h-3 w-3 rounded-full border-[2.5px] border-cocoa bg-cherry" />
        WinCake
      </Link>
      {children}
    </div>
  );
}
