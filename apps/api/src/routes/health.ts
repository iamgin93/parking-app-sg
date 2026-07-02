import type { FastifyInstance } from "fastify";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async () => {
    const healthResponse: Record<string, unknown> = {
      status: "ok",
      timestamp: new Date().toISOString(),
    };

    if (app.jobs) {
      const jobNames = ["availability-poller", "rate-sync"];
      const jobStatuses: Record<string, unknown> = {};

      for (const name of jobNames) {
        try {
          jobStatuses[name] = await app.jobs.getJobStatus(name);
        } catch {
          jobStatuses[name] = {
            lastRun: null,
            lastStatus: null,
            nextRun: null,
            consecutiveFailures: 0,
          };
        }
      }

      healthResponse.jobs = jobStatuses;
    }

    return healthResponse;
  });
}
