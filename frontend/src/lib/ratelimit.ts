import { Redis } from "@upstash/redis";

export interface Counter {
  /** Increment and return the new count. The key expires `ttlSec` after first hit. */
  hit(key: string, ttlSec: number): Promise<number>;
  peek(key: string): Promise<number>;
}

export class MemoryCounter implements Counter {
  private m = new Map<string, { n: number; exp: number }>();
  async hit(key: string, ttlSec: number) {
    const now = Date.now();
    const cur = this.m.get(key);
    if (!cur || cur.exp < now) {
      this.m.set(key, { n: 1, exp: now + ttlSec * 1000 });
      return 1;
    }
    cur.n++;
    return cur.n;
  }
  async peek(key: string) {
    const cur = this.m.get(key);
    return cur && cur.exp >= Date.now() ? cur.n : 0;
  }
}

class RedisCounter implements Counter {
  constructor(private r: Redis) {}
  async hit(key: string, ttlSec: number) {
    const n = await this.r.incr(key);
    if (n === 1) await this.r.expire(key, ttlSec);
    return n;
  }
  async peek(key: string) {
    return Number((await this.r.get<number>(key)) ?? 0);
  }
}

const g = globalThis as unknown as { __wcCounter?: Counter };

export function counter(): Counter {
  if (!g.__wcCounter) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if ((!url || !token) && process.env.NODE_ENV === "production") {
      throw new Error("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required");
    }
    g.__wcCounter = url && token ? new RedisCounter(new Redis({ url, token })) : new MemoryCounter();
  }
  return g.__wcCounter;
}

export function setCounterForTests(c: Counter) {
  g.__wcCounter = c;
}
