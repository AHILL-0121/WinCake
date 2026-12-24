import { notFound } from "next/navigation";
import { CrumbPlayground } from "@/components/CrumbPlayground";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CrumbPlayground />;
}
