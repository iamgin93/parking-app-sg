import type { FastifyInstance } from "fastify";
import { searchQuerySchema, carparkIdParamSchema, carparkDetailQuerySchema, compareQuerySchema } from "../validation/parking-schemas.js";
import type { SearchQueryInput, CarparkIdParam, CarparkDetailQueryInput, CompareQueryInput } from "../validation/parking-schemas.js";
import { searchCarparks } from "../services/search.js";
import { getCarparkDetail } from "../services/carpark-detail.js";
import { compareCarparks } from "../services/comparison.js";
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

  app.get<{ Params: CarparkIdParam; Querystring: CarparkDetailQueryInput }>("/carparks/:id", async (request, reply) => {
    const parsed = carparkIdParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid carpark ID format",
          details: parsed.error.issues,
        },
      });
    }

    const { id } = parsed.data;
    const startTime = request.query.arrive_at;
    const duration = request.query.duration;

    const result = await getCarparkDetail(db, id, calculateParkingCost, startTime, duration);

    if (!result) {
      return reply.status(404).send({
        error: {
          code: "NOT_FOUND",
          message: `Carpark with ID ${id} not found`,
        },
      });
    }

    return { data: result };
  });

  app.get<{ Querystring: CompareQueryInput }>("/compare", async (request, reply) => {
    const parsed = compareQuerySchema.safeParse(request.query);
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
    const destination = params.dest_lat != null && params.dest_lng != null
      ? { lat: params.dest_lat, lng: params.dest_lng }
      : undefined;

    const result = await compareCarparks(
      db,
      params.ids,
      params.duration,
      calculateParkingCost,
      params.arrive_at,
      destination
    );

    return { data: result };
  });
}
