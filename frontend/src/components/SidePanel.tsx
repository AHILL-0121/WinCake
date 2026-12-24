import { Crumb } from "./Crumb";

/** Shown beside the app on screens 1024px and wider. Hidden on phones. */
export function SidePanel() {
  return (
    <aside className="side" aria-label="How WinCake works">
      <Crumb mood="happy" size={110} />
      <h2 className="text-[44px] leading-[1.02]">
        Your friends saw wins <span className="text-cherry">you didn&apos;t.</span>
      </h2>
      <ol className="steps">
        <li>Bake a cake with just a nickname. Share the link.</li>
        <li>Friends drop sealed flags, each naming one win. Even you can&apos;t peek.</li>
        <li>On 1 January, open your cake, read them one by one, and share your top three.</li>
      </ol>
      <p className="text-sm">No sign-up. Flags are deleted 60 days after the reveal.</p>
    </aside>
  );
}
