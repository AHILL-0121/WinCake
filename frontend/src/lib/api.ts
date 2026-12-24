import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { hash, safeEqual } from "./crypto";
import { repo } from "./db";
import type { Cake } from "./db/types";

export class ApiError extends Error {
  constructor(
    public status: 400 | 403 | 404 | 409 | 429 | 500,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, { ...init, headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) } });
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler so every failure uses the documented error shape. */
export function route<C>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return errorResponse(e.status, e.code, e.message);
      if (e instanceof ZodError) {
        return errorResponse(400, "INVALID", e.issues[0]?.message ?? "That doesn't look right. Please check and try again.");
      }
      console.error(e);
      return errorResponse(500, "SERVER", "Something went wrong on our side. Your text is safe, please try again.");
    }
  };
}

export async function parseBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "INVALID", "We couldn't read that request.");
  }
}

/** CSRF defence for cookie-authenticated, state-changing routes. */
export function requireSameOrigin(req: Request, strict: boolean) {
  const origin = req.headers.get("origin");
  if (!origin) {
    if (strict) throw new ApiError(403, "FORBIDDEN", "This request has to come from the WinCake site.");
    return;
  }
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let ok = false;
  try {
    const o = new URL(origin);
    const app = process.env.APP_URL ? new URL(process.env.APP_URL) : null;
    ok = o.host === host || (app !== null && o.host === app.host);
  } catch {
    ok = false;
  }
  if (!ok) throw new ApiError(403, "FORBIDDEN", "This request has to come from the WinCake site.");
}

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export const ownerCookieName = (slug: string) => `wc_o_${slug}`;
export const DEVICE_COOKIE = "wc_device";

export function cookieString(name: string, value: string, maxAgeSec: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax${secure}`;
}

export function isOwnerOf(req: Request, cake: Cake): boolean {
  const tok = readCookie(req, ownerCookieName(cake.slug));
  return Boolean(tok) && safeEqual(hash(tok!, "owner"), cake.ownerTokenHash);
}

export async function loadCake(slug: string): Promise<Cake> {
  const cake = await repo().getCakeBySlug(slug);
  if (!cake) throw new ApiError(404, "NOT_FOUND", "We couldn't find that cake. It may have been deleted.");
  return cake;
}

/** Netlify sets x-nf-client-connection-ip itself, so it cannot be spoofed; x-forwarded-for can. */
export function clientIp(req: Request): string {
  const nf = req.headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}
