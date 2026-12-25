import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SidePanel } from "@/components/SidePanel";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: "WinCake: your friends saw wins you missed",
  description: "You think you did nothing in 2026? Your friends disagree. Friends add flags to your cake. They stay sealed until 1 January.",
  openGraph: { title: "WinCake", description: "You think you did nothing in 2026? Your friends disagree.", type: "website" },
  // The design is a light theme only. Tells the Dark Reader extension not to restyle the page.
  other: { "darkreader-lock": "true" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFF8F4", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // suppressHydrationWarning: browser extensions (Dark Reader, translators) add attributes to <html> before React loads.
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <div className="page">
          <SidePanel />
          {children}
        </div>
        <footer className="foot">
          Dev by{" "}
          <a href="https://sa-portfolio-psi.vercel.app/?ref=wincake" target="_blank" rel="noopener noreferrer">SA</a>
        </footer>
      </body>
    </html>
  );
}
