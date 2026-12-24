import type { Config } from "@netlify/functions";

// Daily retention job (03:00 UTC). Netlify has no vercel.json-style cron for route handlers,
// so a scheduled function calls the protected route. URL is set by Netlify; APP_URL wins if present.
export default async () => {
  const base = process.env.APP_URL ?? process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("cleanup: APP_URL/URL or CRON_SECRET missing");
    return;
  }
  const res = await fetch(`${base.replace(/\/$/, "")}/api/cron/cleanup`, { headers: { authorization: `Bearer ${secret}` } });
  console.log("cleanup:", res.status, await res.text());
};

export const config: Config = { schedule: "0 3 * * *" };
