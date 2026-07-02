import { describe, it, expect, beforeEach } from "vitest";
import Fastify from "fastify";
import { healthRoutes } from "../routes/health.js";

describe("Health endpoint with jobs", () => {
  let app: Fastify.FastifyInstance;

  beforeEach(async () => {
    app = Fastify();
    await app.register(healthRoutes);
  });

  it("should return basic health status when jobs are not available", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.status).toBe("ok");
    expect(body.timestamp).toBeDefined();
    expect(body.jobs).toBeUndefined();
  });

  it("should return job status when jobs are available", async () => {
    const mockJobRunner = {
      getJobStatus: async (name: string) => ({
        lastRun: "2026-07-02T10:35:00Z",
        lastStatus: "success",
        nextRun: "2026-07-02T10:40:00Z",
        consecutiveFailures: 0,
      }),
      getQueue: (name: string) => ({}),
    };

    app.decorate("jobs", mockJobRunner as any);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.status).toBe("ok");
    expect(body.jobs).toBeDefined();
    expect(body.jobs["availability-poller"].lastStatus).toBe("success");
    expect(body.jobs["rate-sync"].lastStatus).toBe("success");
  });

  it("should handle job status fetch errors gracefully", async () => {
    const mockJobRunner = {
      getJobStatus: async () => {
        throw new Error("Redis connection failed");
      },
      getQueue: (name: string) => ({}),
    };

    app.decorate("jobs", mockJobRunner as any);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.jobs["availability-poller"].lastStatus).toBeNull();
  });
});
