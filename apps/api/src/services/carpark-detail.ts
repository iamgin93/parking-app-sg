import { sql } from "drizzle-orm";
import type { DB } from "../db/index.js";
import { calculateParkingCost } from "./rate-calculator.js";
import type {
  Carpark,
  RateCard as RateCardType,
  CarparkAvailability,
  CostBreakdown,
  RateCalculatorInput,
  RateCalculatorOutput,
  RateCalculationError,
} from "@parksmart/shared";

export interface CarparkDetail {
  carpark: Carpark;
  rateCard: RateCardType | null;
  availability: CarparkAvailability | null;
  rateBreakdown: {
    duration: number;
    label: string;
    breakdown: CostBreakdown | null;
  }[];
}

const COMMON_DURATIONS = [
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
];

export async function getCarparkDetail(
  db: DB,
  carparkId: string,
  calculateCost: (input: RateCalculatorInput) => RateCalculatorOutput | RateCalculationError,
  startTime?: string,
  duration?: number
): Promise<CarparkDetail | null> {
  const arriveAt = startTime || new Date().toISOString();

  const result = await db.execute(sql`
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
    WHERE c.id = ${carparkId} AND c.is_active = true
  `);

  if (result.rows.length === 0) return null;

  const row: any = result.rows[0];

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

  const durations = duration
    ? [{ minutes: duration, label: `${duration} minutes` }]
    : COMMON_DURATIONS;

  const rateBreakdown = durations.map(({ minutes, label }) => {
    if (!rateCard) return { duration: minutes, label, breakdown: null };

    const calcResult = calculateCost({
      rateCard,
      startTime: arriveAt,
      durationMinutes: minutes,
    });

    const breakdown: CostBreakdown | null = "breakdown" in calcResult
      ? calcResult.breakdown
      : null;

    return { duration: minutes, label, breakdown };
  });

  return {
    carpark,
    rateCard,
    availability,
    rateBreakdown,
  };
}
