import { MemoryRepo } from "./memory";
import { NeonRepo } from "./neon";
import type { Repo } from "./types";

const g = globalThis as unknown as { __wcRepo?: Repo };

/** Neon when DATABASE_URL is set, otherwise an in-memory store for local development. */
export function repo(): Repo {
  if (!g.__wcRepo) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required");
    g.__wcRepo = url ? new NeonRepo(url) : new MemoryRepo();
  }
  return g.__wcRepo;
}

export function setRepoForTests(r: Repo) {
  g.__wcRepo = r;
}
