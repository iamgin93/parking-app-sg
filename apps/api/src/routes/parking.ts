import type { FastifyInstance } from "fastify";
import { searchQuerySchema } from "../validation/parking-schemas.js";
import type { SearchQueryInput } from "../validation/parking-schemas.js";
import { searchCarparks } from "../services/search.js";
import { calculateParkingCost } from "../services/rate-calculator.js";
import { db } from "../db/index.js";

export async function parkingRoutes(app: FastifyInstance) {
  app.get<{ Querystring: SearchQueryInput }>("/search", async (request, reply) => {
    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues.map((i) => i.message).join(", "),
          details: parsed.error.issues,
        },
      });
    }

    const params = parsed.data;
    const result = await searchCarparks(db, {
      lat: params.lat,
      lng: params.lng,
      radius: params.radius,
      duration: params.duration,
      arriveAt: params.arrive_at,
      filters: params.filters,
      sort: params.sort,
      page: params.page,
      limit: params.limit,
    }, calculateParkingCost);

    return { data: result };
  });
}
