import { sql } from "drizzle-orm";
import type { DB } from "../db/index.js";
import { calculateWalkingDistance, estimateWalkingTime } from "./walking-distance.js";
import type {
  ParkingSearchResult,
  Carpark,
  RateCard as RateCardType,
  CarparkAvailability,
  CostBreakdown,
  RateCalculatorInput,
  RateCalculatorOutput,
  RateCalculationError,
  SortBy,
} from "@parksmart/shared";

export interface SearchParams {
  lat: number;
  lng: number;
  radius: number;
  duration: number;
  arriveAt?: string;
  filters?: string[];
  sort: SortBy;
  page: number;
  limit: number;
}

export interface SearchResult {
  data: ParkingSearchResult[];
  meta: {
    count: number;
    page: number;
    limit: number;
    totalResults: number;
  };
}

export async function searchCarparks(
  db: DB,
  params: SearchParams,
  calculateCost: (input: RateCalculatorInput) => RateCalculatorOutput | RateCalculationError
): Promise<SearchResult> {
  const startTime = params.arriveAt || new Date().toISOString();

  const operatorFilter = params.filters?.length
    ? sql`AND c.operator_type IN (${sql.join(params.filters.map(f => sql`${f}`), sql`, `)})`
    : sql``;

  const nearbyCarparks = await db.execute(sql`
    SELECT
      c.id,
      c.external_id,
      c.name,
      c.operator,
      c.operator_type,
      c.address,
      c.postal_code,
      ST_Y(c.location::geometry) as lat,
      ST_X(c.location::geometry) as lng,
      c.total_lots,
      c.sheltered,
      c.has_ev_charger,
      c.has_motorcycle,
      c.has_disabled,
      c.has_bicycle,
      c.payment_methods,
      c.confidence,
      c.last_verified,
      c.is_active,
      ST_Distance(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography) as distance_meters,
      rc.rates as rate_card_rates,
      rc.id as rate_card_id,
      rc.carpark_id as rate_card_carpark_id,
      rc.effective_from as rate_card_effective_from,
      rc.effective_to as rate_card_effective_to,
      rc.source as rate_card_source,
      rc.verified_at as rate_card_verified_at,
      ca.available_lots as avail_available_lots,
      ca.total_lots as avail_total_lots,
      ca.occupancy_pct as avail_occupancy_pct,
      ca.updated_at as avail_updated_at
    FROM carparks c
    LEFT JOIN rate_cards rc ON rc.carpark_id = c.id AND rc.effective_to IS NULL
    LEFT JOIN carpark_availability ca ON ca.carpark_id = c.id AND ca.vehicle_type = 'car'
    WHERE c.is_active = true
      AND ST_DWithin(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography, ${params.radius})
      ${operatorFilter}
    ORDER BY ST_Distance(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography)
    LIMIT ${params.limit}
    OFFSET ${(params.page - 1) * params.limit}
  `);

  const destPoint = { lat: params.lat, lng: params.lng };
  const results: ParkingSearchResult[] = nearbyCarparks.rows.map((row: any) => {
    const carpark: Carpark = {
      id: row.id,
      externalId: row.external_id,
      name: row.name,
      operator: row.operator,
      operatorType: row.operator_type,
      address: row.address,
      postalCode: row.postal_code,
      location: { lat: parseFloat(row.lat), lng: parseFloat(row.lng) },
      totalLots: row.total_lots,
      sheltered: row.sheltered ?? false,
      hasEvCharger: row.has_ev_charger ?? false,
      hasMotorcycle: row.has_motorcycle ?? true,
      hasDisabled: row.has_disabled ?? false,
      hasBicycle: row.has_bicycle ?? false,
      paymentMethods: row.payment_methods ?? [],
      confidence: row.confidence ?? 0.8,
      lastVerified: row.last_verified,
      isActive: row.is_active ?? true,
    };

    const rateCard: RateCardType | null = row.rate_card_id
      ? {
          id: row.rate_card_id,
          carparkId: row.rate_card_carpark_id,
          rates: row.rate_card_rates,
          effectiveFrom: row.rate_card_effective_from,
          effectiveTo: row.rate_card_effective_to,
          source: row.rate_card_source,
          verifiedAt: row.rate_card_verified_at,
        }
      : null;

    const availability: CarparkAvailability | null = row.avail_available_lots != null
      ? {
          carparkId: row.id,
          vehicleType: "car",
          availableLots: row.avail_available_lots,
          totalLots: row.avail_total_lots,
          occupancyPct: row.avail_occupancy_pct,
          updatedAt: row.avail_updated_at,
        }
      : null;

    const walkingDistance = calculateWalkingDistance(carpark.location, destPoint);
    const walkingTime = estimateWalkingTime(walkingDistance);

    let costBreakdown: CostBreakdown | null = null;
    if (rateCard && params.duration > 0) {
      const calcResult = calculateCost({
        rateCard,
        startTime,
        durationMinutes: params.duration,
      });
      if ("breakdown" in calcResult) {
        costBreakdown = calcResult.breakdown;
      }
    }

    return {
      carpark,
      rateCard,
      availability,
      costBreakdown,
      walkingDistanceMeters: walkingDistance,
      walkingTimeMinutes: walkingTime,
    };
  });

  const sorted = sortResults(results, params.sort);

  const totalCountResult = await db.execute(sql`
    SELECT COUNT(*) as total
    FROM carparks c
    WHERE c.is_active = true
      AND ST_DWithin(c.location, ST_MakePoint(${params.lng}, ${params.lat})::geography, ${params.radius})
      ${operatorFilter}
  `);

  return {
    data: sorted,
    meta: {
      count: sorted.length,
      page: params.page,
      limit: params.limit,
      totalResults: Number(totalCountResult.rows[0].total),
    },
  };
}

function sortResults(results: ParkingSearchResult[], sort: SortBy): ParkingSearchResult[] {
  switch (sort) {
    case "cost":
      return [...results].sort((a, b) => {
        const aCost = a.costBreakdown?.totalCost ?? Infinity;
        const bCost = b.costBreakdown?.totalCost ?? Infinity;
        return aCost - bCost;
      });
    case "distance":
      return [...results].sort((a, b) =>
        (a.walkingDistanceMeters ?? Infinity) - (b.walkingDistanceMeters ?? Infinity)
      );
    case "walking_time":
      return [...results].sort((a, b) =>
        (a.walkingTimeMinutes ?? Infinity) - (b.walkingTimeMinutes ?? Infinity)
      );
  }
}
