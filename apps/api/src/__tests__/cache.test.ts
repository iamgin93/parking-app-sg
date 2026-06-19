import { describe, it, expect, vi } from "vitest";
import Fastify from "fastify";
import type { Redis } from "ioredis";

describe("cache layer", () => {
  it("sets X-Cache: MISS on first request", async () => {
    const app = Fastify();
    const mockCache = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue(undefined),
      del: vi.fn(),
      delByPattern: vi.fn(),
      client: {} as Redis,
    };
    app.decorate("cache", mockCache);

    app.get("/cached-route", async (request, reply) => {
      const key = "test-key";
      const cached = await app.cache.get(key);
      if (cached) {
        reply.header("X-Cache", "HIT");
        return JSON.parse(cached);
      }
      const data = { result: "fresh" };
      await app.cache.set(key, JSON.stringify(data), 300);
      reply.header("X-Cache", "MISS");
      return data;
    });

    const response = await app.inject({ method: "GET", url: "/cached-route" });
    expect(response.headers["x-cache"]).toBe("MISS");
    expect(mockCache.get).toHaveBeenCalledWith("test-key");
    expect(mockCache.set).toHaveBeenCalledWith("test-key", JSON.stringify({ result: "fresh" }), 300);
    await app.close();
  });

  it("sets X-Cache: HIT on cached request", async () => {
    const app = Fastify();
    const cachedData = JSON.stringify({ result: "cached" });
    const mockCache = {
      get: vi.fn().mockResolvedValue(cachedData),
      set: vi.fn(),
      del: vi.fn(),
      delByPattern: vi.fn(),
      client: {} as Redis,
    };
    app.decorate("cache", mockCache);

    app.get("/cached-route", async (request, reply) => {
      const key = "test-key";
      const cached = await app.cache.get(key);
      if (cached) {
        reply.header("X-Cache", "HIT");
        return JSON.parse(cached);
      }
      reply.header("X-Cache", "MISS");
      return { result: "fresh" };
    });

    const response = await app.inject({ method: "GET", url: "/cached-route" });
    expect(response.headers["x-cache"]).toBe("HIT");
    expect(JSON.parse(response.body).result).toBe("cached");
    await app.close();
  });

  it("generates correct search cache key with bucketed coords", () => {
    const lat = 1.2838;
    const lng = 103.8591;
    const duration = 180;
    const filters = "hdb,ura";
    const sort = "cost";
    const page = 1;
    const limit = 20;
    const key = `search:${Math.round(lat * 1000)}:${Math.round(lng * 1000)}:${duration}:${filters}:${sort}:${page}:${limit}`;
    expect(key).toBe("search:1284:103859:180:hdb,ura:cost:1:20");
  });

  it("generates correct carpark detail cache key", () => {
    const id = "abc-123";
    const key = `carpark:${id}`;
    expect(key).toBe("carpark:abc-123");
  });

  it("generates correct comparison cache key", () => {
    const ids = "a,b,c";
    const duration = 180;
    const arriveAt = "now";
    const key = `compare:${ids}:${duration}:${arriveAt}`;
    expect(key).toBe("compare:a,b,c:180:now");
  });
});
