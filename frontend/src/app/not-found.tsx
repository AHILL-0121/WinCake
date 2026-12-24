import Link from "next/link";
import { Crumb } from "@/components/Crumb";

export default function NotFound() {
  return (
    <main className="shell">
      <h1 className="text-[34px]">This cake isn&apos;t here.</h1>
      <div className="flex justify-center"><Crumb mood="sleepy" size={150} /></div>
      <p>The link may be mistyped, or the owner deleted the cake. No harm done.</p>
      <Link href="/" className="btn mt-auto">Bake a new cake</Link>
    </main>
  );
}
