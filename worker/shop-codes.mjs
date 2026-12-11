import { DurableObject } from "cloudflare:workers";

const servers = new Set(["us", "eu", "asia", "cht"]);
const cacheDuration = 60_000;
const api = "https://gameta.gg/petit-planet/api";
const cropIds = new Set([30215, 120027, 120082]);
const noCache = { "Cache-Control": "no-store" };
const proxyRoutes = {
  "/v1/market": { path: "/planets/market" },
  "/v1/trading/offers": { path: "/trading/offers" },
  "/v1/trading/requests": { path: "/trading/requests" }
};

function corsHeaders(origin) {
  return { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Cache-Control": "no-store" };
}

function busy(retryAfter) {
  return Response.json({ error: "Try again shortly." }, {
    status: 503,
    headers: { ...noCache, "Retry-After": String(retryAfter) }
  });
}

function codeRows(items, quantity) {
  const sellers = new Map();
  for (const item of items || []) {
    const { code, price } = item;
    if (typeof code !== "string" || !code.trim() || !Number.isSafeInteger(price) || price < 0) continue;
    const qty = Number.isSafeInteger(item[quantity]) && item[quantity] >= 0 ? item[quantity] : null;
    if (!sellers.has(code) || sellers.get(code)[1] > price) {
      sellers.set(code, [code, price, qty]);
    }
  }
  return [...sellers.values()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
}

function marketRows(payload, now) {
  const offers = Object.fromEntries([...cropIds].map((id) => [String(id), []]));
  for (const planet of payload.planets || []) {
    const market = planet.greenmarket;
    const code = planet.code;
    const reset = planet.resets?.prices;
    if (!planet.current || !market?.open || typeof code !== "string" || !code
        || !Number.isInteger(reset) || reset <= now) continue;
    for (const crop of market.crops || []) {
      const item = crop.item_id;
      const coin = crop.coin;
      if (!offers[item] || !Number.isSafeInteger(coin) || coin < 0) continue;
      offers[item].push([code, coin, reset]);
    }
  }
  for (const rows of Object.values(offers)) {
    rows.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    rows.length = Math.min(rows.length, 25);
  }
  return offers;
}

function tradingItems(payload) {
  const items = {};
  for (const item of payload.items || []) {
    if (!Number.isSafeInteger(item.id) || !Number.isSafeInteger(item.price) || item.price < 0
        || !Number.isSafeInteger(item.n) || item.n <= 0) continue;
    items[String(item.id)] = [item.price, item.n];
  }
  return items;
}

function tradingRequests(payload, server) {
  return (payload.requests || []).filter((row) =>
    row.server === server && Array.isArray(row.want) && row.give && typeof row.give === "object");
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: { "Accept": "application/json", "User-Agent": "StarseaFieldbook/1.0" },
    signal: AbortSignal.timeout(12_000),
    cf: { cacheEverything: true, cacheTtl: 60 }
  });
  if (response.status === 429) {
    const retryAfter = Math.max(15, Math.min(120, Number(response.headers.get("Retry-After")) || 30));
    throw Object.assign(new Error("Gameta rate limit"), { retryAfter });
  }
  if (!response.ok) throw new Error(`Gameta returned HTTP ${response.status}`);
  return response.json();
}

async function proxyCached(cacheKey, upstream, origin, ctx) {
  const cache = caches.default;
  let cached = await cache.match(cacheKey);
  if (!cached) {
    const response = await fetch(upstream, {
      headers: { "Accept": "application/json", "User-Agent": "StarseaFieldbook/1.0" },
      signal: AbortSignal.timeout(12_000),
      cf: { cacheEverything: true, cacheTtl: 60 }
    });
    if (!response.ok) {
      return new Response(response.body, {
        status: response.status,
        headers: { ...corsHeaders(origin), "Content-Type": "application/json" }
      });
    }
    cached = new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("Content-Type") || "application/json",
        "Cache-Control": "public, max-age=60"
      }
    });
    ctx.waitUntil(cache.put(cacheKey, cached.clone()).catch(() => {}));
  }
  return new Response(cached.body, {
    status: cached.status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": cached.headers.get("Content-Type") || "application/json"
    }
  });
}

async function proxyJson(request, ctx, route, origin) {
  const url = new URL(request.url);
  const server = url.searchParams.get("server");
  if (!servers.has(server)) {
    return Response.json({ error: "Invalid server." }, { status: 400, headers: corsHeaders(origin) });
  }
  const upstream = new URL(`${api}${route.path}`);
  upstream.search = new URLSearchParams({ server }).toString();
  const cacheKey = new Request(`https://cache.starsea-fieldbook.internal${route.path}?server=${server}`);
  return proxyCached(cacheKey, upstream, origin, ctx);
}

async function proxyTradingItem(request, ctx, origin) {
  const url = new URL(request.url);
  const server = url.searchParams.get("server");
  const id = url.searchParams.get("id") || "";
  if (!servers.has(server) || !/^[1-9]\d{0,8}$/.test(id)) {
    return Response.json({ error: "Invalid server or item." }, { status: 400, headers: corsHeaders(origin) });
  }
  const cacheKey = new Request(`https://cache.starsea-fieldbook.internal/trading/item?server=${server}&id=${id}`);
  let cached = await caches.default.match(cacheKey);
  if (!cached) {
    const upstream = new URL(`${api}/trading/offers/item`);
    upstream.search = new URLSearchParams({ server, id }).toString();
    const report = await getJson(upstream);
    if (!Array.isArray(report.racks) || (report.racks.length && report.id !== Number(id))) {
      return Response.json({ error: "Unexpected trading item." }, { status: 502, headers: corsHeaders(origin) });
    }
    const body = JSON.stringify({
      server,
      id: Number(id),
      updated: Date.now(),
      expires: Date.now() + cacheDuration,
      rows: codeRows(report.racks, "n")
    });
    cached = new Response(body, {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" }
    });
    ctx.waitUntil(caches.default.put(cacheKey, cached.clone()).catch(() => {}));
  }
  return new Response(cached.body, {
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    if (origin !== env.FIELDBOOK_ORIGIN) return new Response(null, { status: 403 });
    const headers = corsHeaders(origin);
    if (request.method !== "GET") return new Response(null, { status: 405, headers });

    if (url.pathname === "/v1/shops") {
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

    try {
      if (url.pathname === "/v1/trading/item") return await proxyTradingItem(request, ctx, origin);
      const route = proxyRoutes[url.pathname];
      if (!route) return new Response(null, { status: 404, headers });
      return await proxyJson(request, ctx, route, origin);
    } catch (error) {
      console.error("Request failed", url.pathname, error?.stack || error);
      const retryAfter = Math.max(10, Number(error.retryAfter) || 10);
      return Response.json({ error: "Gameta is temporarily unavailable." }, {
        status: 503,
        headers: { ...headers, "Retry-After": String(retryAfter) }
      });
    }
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
    const url = new URL(`${api}/planets/glenn/item`);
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
      if (!Array.isArray(report.sellers) || (report.sellers.length && report.id !== id)) return { retryAfter: 10 };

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
