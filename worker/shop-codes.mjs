import { DurableObject } from "cloudflare:workers";

const servers = new Set(["us", "eu", "asia", "cht"]);
const cacheDuration = 60_000;
const upstream = "https://gameta.gg/petit-planet/api/planets/glenn/item";
const noCache = { "Cache-Control": "no-store" };

function busy(retryAfter) {
  return Response.json({ error: "Try again shortly." }, {
    status: 503,
    headers: { ...noCache, "Retry-After": String(retryAfter) }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/v1/shops") return new Response(null, { status: 404 });
    const origin = request.headers.get("Origin");
    if (origin !== env.FIELDBOOK_ORIGIN) return new Response(null, { status: 403 });
    const headers = { ...noCache, "Access-Control-Allow-Origin": origin, "Vary": "Origin" };
    if (request.method !== "GET") return new Response(null, { status: 405, headers });
    const server = url.searchParams.get("server");
    const id = url.searchParams.get("id") || "";
    if (!servers.has(server) || !/^[1-9]\d{0,8}$/.test(id)) {
      return Response.json({ error: "Invalid server or item." }, { status: 400, headers });
    }

    url.search = new URLSearchParams({ server, id }).toString();
    const response = await env.SHOP_CACHE.getByName("glenn").fetch(url);
    const result = new Response(response.body, response);
    for (const [name, value] of Object.entries(headers)) result.headers.set(name, value);
    return result;
  }
};

export class ShopCodeCache extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS codes (key TEXT PRIMARY KEY, expires INTEGER NOT NULL, body TEXT NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS expires_index ON codes (expires)");
    this.pending = new Map();
    this.nextRequest = 0;
    this.pausedUntil = 0;
    this.lastCleanup = 0;
  }

  async fetch(request) {
    const { searchParams } = new URL(request.url);
    const server = searchParams.get("server");
    const id = Number(searchParams.get("id"));
    const key = `${server}/${id}`;
    const now = Date.now();
    if (now - this.lastCleanup >= 300_000) {
      this.sql.exec("DELETE FROM codes WHERE expires <= ?", now);
      this.lastCleanup = now;
    }
    const cached = this.sql.exec("SELECT body FROM codes WHERE key = ? AND expires > ?", key, now).toArray()[0];
    if (cached) return new Response(cached.body, { headers: { "Content-Type": "application/json" } });

    let task = this.pending.get(key);
    if (!task) {
      if (this.pausedUntil > now) return busy(Math.ceil((this.pausedUntil - now) / 1000));
      if (this.pending.size >= 8) return busy(5);
      const start = Math.max(now, this.nextRequest);
      this.nextRequest = start + 500;
      task = this.loadCodes(key, server, id, start - now).finally(() => this.pending.delete(key));
      this.pending.set(key, task);
    }
    const result = await task;
    return result.body
      ? new Response(result.body, { headers: { "Content-Type": "application/json" } })
      : busy(result.retryAfter);
  }

  async loadCodes(key, server, id, delay) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    if (this.pausedUntil > Date.now()) return { retryAfter: Math.ceil((this.pausedUntil - Date.now()) / 1000) };
    const url = new URL(upstream);
    url.search = new URLSearchParams({ server, id: String(id) }).toString();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5_000), redirect: "manual" });
      if (response.status === 429) {
        const retryAfter = Math.max(15, Math.min(120, Number(response.headers.get("Retry-After")) || 30));
        this.pausedUntil = Date.now() + retryAfter * 1000;
        return { retryAfter };
      }
      if (!response.ok) {
        console.warn("Gameta returned HTTP", response.status, "for", key);
        return { retryAfter: 10 };
      }
      const report = await response.json();
      if (report.id !== id || !Array.isArray(report.sellers)) return { retryAfter: 10 };

      const sellers = new Map();
      for (const { code, price, stock } of report.sellers) {
        if (typeof code !== "string" || !code.trim() || !Number.isSafeInteger(price) || price < 0) continue;
        if (!sellers.has(code) || sellers.get(code)[1] > price) {
          sellers.set(code, [code, price, Number.isSafeInteger(stock) && stock >= 0 ? stock : null]);
        }
      }
      const rows = [...sellers.values()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
      const updated = Date.now();
      const body = JSON.stringify({ server, id, updated, expires: updated + cacheDuration, rows });
      this.sql.exec("INSERT OR REPLACE INTO codes (key, expires, body) VALUES (?, ?, ?)", key, updated + cacheDuration, body);
      return { body };
    } catch (error) {
      console.warn("Glenn lookup failed for", key, error.message);
      return { retryAfter: 10 };
    }
  }
}
