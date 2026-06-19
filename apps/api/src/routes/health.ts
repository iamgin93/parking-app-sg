import type { FastifyInstance } from "fastify";

/**
 * Health check routes — used by Docker, Kubernetes, and monitoring
 * to verify the server is alive and responding.
 */
export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async () => {
    return { status: "ok", timestamp: new Date().toISOString() };
  });
}
