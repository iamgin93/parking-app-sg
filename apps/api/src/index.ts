import Fastify from "fastify";
import { corsPlugin } from "./plugins/cors.js";
import { errorHandlerPlugin } from "./plugins/error-handler.js";
import { cachePlugin } from "./plugins/cache.js";
import jobsPlugin from "./plugins/jobs.js";
import { healthRoutes } from "./routes/health.js";
import { parkingRoutes } from "./routes/parking.js";

const app = Fastify({
  logger: true,
});

await app.register(corsPlugin);
await app.register(errorHandlerPlugin);
await app.register(cachePlugin);
await app.register(jobsPlugin);
app.register(healthRoutes);
app.register(parkingRoutes, { prefix: "/api/v1/parking" });

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    const host = process.env.HOST || "0.0.0.0";

    await app.listen({ port, host });
    console.log(`ParkSmart API running on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
