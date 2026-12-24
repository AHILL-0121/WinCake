import { describe, expect, it } from "vitest";
import { matchesBlocklist } from "@/lib/blocklist";
import { layersFor, moodFor, nextThreshold } from "@/lib/config";
import { isValidTimeZone, revealAtFor } from "@/lib/time";
import { createFlagSchema, createCakeSchema, cleanText } from "@/lib/validation";
import { canReadFlags } from "@/lib/access";
import { moderate } from "@/lib/moderation";
import type { Cake } from "@/lib/db/types";

const now = new Date("2026-12-24T08:00:00Z");

describe("reveal time", () => {
  it.each([
    ["UTC", "2027-01-01T00:00:00.000Z"],
    ["Asia/Kolkata", "2026-12-31T18:30:00.000Z"],
    ["America/New_York", "2027-01-01T05:00:00.000Z"],
    ["Pacific/Auckland", "2026-12-31T11:00:00.000Z"],
  ])("is 1 Jan 00:00 local in %s", (tz, iso) => {
    expect(revealAtFor(tz, now).toISOString()).toBe(iso);
  });
  it("uses the creator's zone year, not the server's", () => {
    // 31 Dec 20:00 UTC is already 1 Jan 2027 in Auckland, so reveal moves to 2028.
    expect(revealAtFor("Pacific/Auckland", new Date("2026-12-31T20:00:00Z")).toISOString()).toBe("2027-12-31T11:00:00.000Z");
  });
  it("falls back for an unknown zone and validates zones", () => {
    expect(isValidTimeZone("Mars/Base")).toBe(false);
    expect(revealAtFor("Mars/Base", now).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
});

describe("layers and mood", () => {
  it("grows at 3, 8 and 15", () => {
    expect([0, 2, 3, 7, 8, 14, 15, 60].map(layersFor)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    expect(nextThreshold(3)).toBe(8);
    expect(nextThreshold(15)).toBeNull();
  });
  it("maps mascot moods", () => {
    expect([0, 1, 2, 3, 14, 15].map((n) => moodFor(n, false))).toEqual(["sleepy", "curious", "curious", "happy", "happy", "overjoyed"]);
    expect(moodFor(0, true)).toBe("overjoyed");
  });
});

describe("validation", () => {
  it("accepts 120 chars and rejects 121", () => {
    expect(createFlagSchema.safeParse({ winText: "a".repeat(120) }).success).toBe(true);
    expect(createFlagSchema.safeParse({ winText: "a".repeat(121) }).success).toBe(false);
  });
  it("rejects empty and whitespace-only text", () => {
    expect(createFlagSchema.safeParse({ winText: "   " }).success).toBe(false);
  });
  it("strips control and bidi characters", () => {
    expect(cleanText("hi\u0000 \u202Ethere\n\n  you")).toBe("hi there you");
  });
  it("keeps markup as inert text", () => {
    expect(createFlagSchema.parse({ winText: "<script>x</script>" }).winText).toBe("<script>x</script>");
  });
  it("validates cake input", () => {
    expect(createCakeSchema.safeParse({ nickname: "Kavin", timezone: "Asia/Kolkata" }).success).toBe(true);
    expect(createCakeSchema.safeParse({ nickname: "", timezone: "Asia/Kolkata" }).success).toBe(false);
    expect(createCakeSchema.safeParse({ nickname: "K", timezone: "Nope/Zone" }).success).toBe(false);
    expect(createCakeSchema.safeParse({ nickname: "K", timezone: "UTC", style: "purple" }).success).toBe(false);
  });
});

describe("blocklist and moderation", () => {
  it("catches English, Tanglish and Tamil script, including leetspeak", () => {
    expect(matchesBlocklist("you are a b1tch")).toBe(true);
    expect(matchesBlocklist("poda punda")).toBe(true);
    expect(matchesBlocklist("தேவடியா")).toBe(true);
  });
  it("lets kind text and look-alike words through", () => {
    expect(matchesBlocklist("Stayed back till 2 a.m. to help me finish my project")).toBe(false);
    expect(matchesBlocklist("grape juice and a classic assessment")).toBe(false);
    expect(matchesBlocklist("நன்றி, எப்போதும் உதவி செய்தாய்")).toBe(false);
  });
  it("holds on blocklist hit", async () => {
    expect(await moderate("what a bitch")).toEqual({ ok: false, reason: "blocklist" });
  });
  it("lets blocklist-clean text through, marked unchecked, when the AI is unavailable", async () => {
    process.env.GROQ_API_KEY = "k";
    process.env.MODERATION_MODEL = "m";
    const down = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
    expect(await moderate("kind words", down)).toEqual({ ok: true, unchecked: true });
    expect(await moderate("what a bitch", down)).toEqual({ ok: false, reason: "blocklist" });
    const flag = (async () => new Response(JSON.stringify({ choices: [{ message: { content: "FLAG" } }] }))) as unknown as typeof fetch;
    expect(await moderate("kind words", flag)).toEqual({ ok: false, reason: "ai" });
    const ok = (async () => new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }))) as unknown as typeof fetch;
    expect(await moderate("kind words", ok)).toEqual({ ok: true });
    // 429 with a short retry-after is retried once; a long one is held without retrying.
    let calls = 0;
    const limited = (async () => (++calls === 1 ? new Response("{}", { status: 429, headers: { "retry-after": "0.01" } }) : new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] })))) as unknown as typeof fetch;
    expect(await moderate("kind words", limited)).toEqual({ ok: true });
    expect(calls).toBe(2);
    let calls2 = 0;
    const longWait = (async () => { calls2++; return new Response("{}", { status: 429, headers: { "retry-after": "30" } }); }) as unknown as typeof fetch;
    expect(await moderate("kind words", longWait)).toEqual({ ok: true, unchecked: true });
    expect(calls2).toBe(1);
    delete process.env.GROQ_API_KEY;
    delete process.env.MODERATION_MODEL;
  });
});

describe("canReadFlags", () => {
  const cake = { revealAt: new Date("2027-01-01T00:00:00Z") } as Cake;
  it("needs owner AND reveal time", () => {
    expect(canReadFlags(cake, true, new Date("2026-12-31T23:59:59Z"))).toBe(false);
    expect(canReadFlags(cake, false, new Date("2027-01-01T00:00:00Z"))).toBe(false);
    expect(canReadFlags(cake, true, new Date("2027-01-01T00:00:00Z"))).toBe(true);
  });
});
