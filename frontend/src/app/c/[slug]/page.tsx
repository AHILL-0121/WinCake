import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CakeClient } from "@/components/CakeClient";
import { repo } from "@/lib/db";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cake = await repo().getCakeBySlug(slug);
  if (!cake) return { title: "WinCake" };
  return {
    title: `Add a flag to ${cake.nickname}'s cake`,
    description: "You think you did nothing in 2026? Your friends disagree. Name one win you saw. It stays sealed until 1 January.",
    robots: { index: false },
    openGraph: {
      title: `Add a flag to ${cake.nickname}'s cake`,
      description: "Name one win you saw. It stays sealed until 1 January.",
      type: "website",
    },
    twitter: { card: "summary_large_image", title: `Add a flag to ${cake.nickname}'s cake`, description: "Name one win you saw. It stays sealed until 1 January." },
  };
}

export default async function CakePage({ params }: Props) {
  const { slug } = await params;
  const cake = await repo().getCakeBySlug(slug);
  if (!cake) notFound();
  return <CakeClient slug={slug} />;
}
