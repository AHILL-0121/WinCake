"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ApiFailure = { code: string; message: string; status: number; offline?: boolean };

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      credentials: "same-origin",
    });
  } catch {
    throw { code: "OFFLINE", message: "We couldn't reach WinCake. Check your connection. Your text is still here.", status: 0, offline: true } satisfies ApiFailure;
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw {
      code: body?.error?.code ?? "SERVER",
      message: body?.error?.message ?? "Something went wrong on our side. Please try again.",
      status: res.status,
    } satisfies ApiFailure;
  }
  return body as T;
}

export type CakeView = {
  slug: string;
  nickname: string;
  style: string;
  revealAt: string;
  serverNow: string;
  closed: boolean;
  flagCount: number;
  isOwner: boolean;
  flagsLeft: number;
  heldCount?: number;
  pinnedCount?: number;
};

/** Cake data, refetched on focus and every 20 s. Also gives a clock offset so the countdown never trusts the device clock. */
export function useCake(slug: string) {
  const [data, setData] = useState<CakeView | null>(null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const offset = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const d = await api<CakeView>(`/api/cakes/${slug}`);
      offset.current = new Date(d.serverNow).getTime() - Date.now();
      setData(d);
      setError(null);
    } catch (e) {
      setError(e as ApiFailure);
    }
  }, [slug]);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => document.visibilityState === "visible" && void refresh(), 20_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  return { data, error, refresh, serverNow: () => Date.now() + offset.current };
}

export function useTick(ms = 1000) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
