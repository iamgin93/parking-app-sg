import Fastify from "fastify";
import { healthRoutes } from "./routes/health.js";

const app = Fastify({
  logger: true,
});

// Register routes
app.register(healthRoutes);

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    const host = process.env.HOST || "0.0.0.0";

    await app.listen({ port, host });
    console.log(`🚀 ParkSmart API running on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
