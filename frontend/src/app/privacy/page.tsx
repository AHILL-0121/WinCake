import Link from "next/link";
import { Brand } from "@/components/Brand";

export const metadata = { title: "Privacy and terms · WinCake" };

export default function Privacy() {
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <main className="shell">
      <Brand />
      <h1 className="text-[32px]">Privacy and terms</h1>
      <div className="flex flex-col gap-3 text-[15px]">
        <p><b>What we collect.</b> A nickname for the cake, the text friends write, an optional sender name, and hashed (not readable) device and network identifiers used only for limits. No accounts, no email, no tracking cookies.</p>
        <p><b>Sealed means sealed.</b> Flag text is never sent to anyone, including the owner, before the reveal at 1 January 00:00 in the owner&apos;s time zone.</p>
        <p><b>Deleted for good.</b> Content is removed 60 days after the reveal. Owners can delete a cake any time.</p>
        <p><b>Keep it kind.</b> Flags are checked automatically. Anything unclear stays hidden. After the reveal, an owner can hide or report any flag.</p>
        <p><b>Report a problem.</b> {contact ? <>Write to <a className="underline" href={`mailto:${contact}`}>{contact}</a>.</> : "Use the Report button on a flag after the reveal."}</p>
      </div>
      <Link href="/" className="btn btn-alt mt-auto">Back home</Link>
    </main>
  );
}
