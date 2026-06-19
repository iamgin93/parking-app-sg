import { z } from "zod";

export const searchQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(100).max(5000).default(500),
  duration: z.coerce.number().int().min(0).max(1440),
  arrive_at: z.string().optional(),
  filters: z.string().optional().transform((val) =>
    val ? val.split(",").filter(Boolean) : undefined
  ),
  sort: z.enum(["cost", "distance", "walking_time"]).default("cost"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const carparkIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const carparkDetailQuerySchema = z.object({
  duration: z.coerce.number().int().min(0).max(1440).optional(),
  arrive_at: z.string().optional(),
});

export const compareQuerySchema = z.object({
  ids: z.string().transform((val, ctx) => {
    const parts = val.split(",");
    if (parts.length > 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Maximum 4 carparks for comparison",
      });
      return z.NEVER;
    }
    if (parts.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least 1 carpark ID required",
      });
      return z.NEVER;
    }
    return parts;
  }),
  duration: z.coerce.number().int().min(0).max(1440),
  dest_lat: z.coerce.number().min(-90).max(90).optional(),
  dest_lng: z.coerce.number().min(-180).max(180).optional(),
  arrive_at: z.string().optional(),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
export type CarparkIdParam = z.infer<typeof carparkIdParamSchema>;
export type CarparkDetailQueryInput = z.infer<typeof carparkDetailQuerySchema>;
export type CompareQueryInput = z.infer<typeof compareQuerySchema>;
