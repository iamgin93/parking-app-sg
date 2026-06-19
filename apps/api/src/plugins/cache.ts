import type { FastifyInstance } from "fastify";
import Redis from "ioredis";

declare module "fastify" {
  interface FastifyInstance {
    cache: {
      get: (key: string) => Promise<string | null>;
      set: (key: string, value: string, ttlSeconds?: number) => Promise<void>;
      del: (key: string) => Promise<void>;
      delByPattern: (pattern: string) => Promise<void>;
      client: Redis;
    };
  }
}

export async function cachePlugin(app: FastifyInstance) {
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const client = new Redis(redisUrl);

  client.on("error", (err) => {
    app.log.error({ err }, "Redis connection error");
  });

  client.on("connect", () => {
    app.log.info("Redis connected");
  });

  app.decorate("cache", {
    get: async (key: string) => {
      try {
        return await client.get(key);
      } catch {
        return null;
      }
    },
    set: async (key: string, value: string, ttlSeconds?: number) => {
      try {
        if (ttlSeconds) {
          await client.set(key, value, "EX", ttlSeconds);
        } else {
          await client.set(key, value);
        }
      } catch {
        app.log.warn(`Cache set failed for key: ${key}`);
      }
    },
    del: async (key: string) => {
      try {
        await client.del(key);
      } catch {
        app.log.warn(`Cache del failed for key: ${key}`);
      }
    },
    delByPattern: async (pattern: string) => {
      try {
        const keys = await client.keys(pattern);
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } catch {
        app.log.warn(`Cache delByPattern failed for pattern: ${pattern}`);
      }
    },
    client,
  });

  app.addHook("onClose", async () => {
    await client.quit();
  });
}
