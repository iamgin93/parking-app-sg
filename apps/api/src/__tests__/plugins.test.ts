import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify from "fastify";
import { corsPlugin } from "../plugins/cors.js";
import { errorHandlerPlugin } from "../plugins/error-handler.js";

describe("Plugins", () => {
  let app: Fastify.FastifyInstance;

  beforeAll(async () => {
    app = Fastify();
    await app.register(corsPlugin);
    await app.register(errorHandlerPlugin);

    app.get("/test-cors", async () => ({ ok: true }));
    app.get("/test-error", async () => {
      throw { statusCode: 400, code: "VALIDATION_ERROR", message: "Invalid input" };
    });
    app.get("/test-not-found", async () => {
      throw { statusCode: 404, code: "NOT_FOUND", message: "Carpark not found" };
    });
    app.get("/test-unknown", async () => {
      throw new Error("something broke");
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("cors plugin adds CORS headers", async () => {
    const response = await app.inject({
      method: "OPTIONS",
      url: "/test-cors",
      headers: { origin: "http://localhost:3001" },
    });
    expect(response.headers["access-control-allow-origin"]).toBeDefined();
  });

  it("error handler returns structured ApiError for 400", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/test-error",
    });
    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("error handler returns structured ApiError for 404", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/test-not-found",
    });
    expect(response.statusCode).toBe(404);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe("NOT_FOUND");
  });

  it("error handler returns 500 for unknown errors", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/test-unknown",
    });
    expect(response.statusCode).toBe(500);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe("INTERNAL_ERROR");
  });
});
