/**
 * ParkSmart shared types
 *
 * These types define the core domain models used across the API
 * and (eventually) the mobile app.
 */

// ─── Operator Types ──────────────────────────────────────────────

export type OperatorType = "hdb" | "ura" | "mall" | "office" | "private";

// ─── Carpark ─────────────────────────────────────────────────────

export interface Carpark {
  id: string;
  externalId: string | null;
  name: string;
  operator: string;
  operatorType: OperatorType;
  address: string | null;
  postalCode: string | null;
  location: {
    lat: number;
    lng: number;
  };
  totalLots: number | null;
  sheltered: boolean;
  hasEvCharger: boolean;
  hasMotorcycle: boolean;
  hasDisabled: boolean;
  hasBicycle: boolean;
  paymentMethods: PaymentMethod[];
  confidence: number;
  lastVerified: string | null;
  isActive: boolean;
}

// ─── Rate Card ───────────────────────────────────────────────────

/**
 * Rate cards are stored as flexible JSON in the database because
 * each operator type has different rate structures.
 *
 * These types define the shape we expect after normalization.
 */

export interface RateCard {
  id: string;
  carparkId: string;
  rates: RateStructureUnion;
  effectiveFrom: string;
  effectiveTo: string | null;
  source: string | null;
  verifiedAt: string | null;
}

export interface RateStructure {
  weekday?: RatePeriod[];
  weekend?: RatePeriod[];
  freeParking?: FreeParkingRules;
  earlyBird?: EarlyBirdRule;
  dailyCap?: number;
  gracePeriodMinutes?: number;
}

export type RateStructureUnion = HdbRate | UraRate | MallRate | OfficeRate | PrivateRate;

export interface HdbRate {
  operatorType: "hdb";
  weekday: RatePeriod[];
  weekend: RatePeriod[];
  freeParking?: FreeParkingRules;
}

export interface UraRate {
  operatorType: "ura";
  weekday: RatePeriod[];
  weekend: RatePeriod[];
  freeParking?: FreeParkingRules;
}

export interface SpendRebate {
  minSpend: number;
  freeMinutes: number;
}

export interface MallRate {
  operatorType: "mall";
  weekday: RatePeriod[];
  weekend: RatePeriod[];
  earlyBird?: EarlyBirdRule;
  dailyCap?: number;
  spendRebate?: SpendRebate;
  gracePeriodMinutes?: number;
}

export interface OfficeRate {
  operatorType: "office";
  earlyBird?: EarlyBirdRule;
  afterEarlyBird?: RatePeriod[];
  weekday: RatePeriod[];
  weekend?: RatePeriod[];
  gracePeriodMinutes?: number;
}

export interface PrivateRate {
  operatorType: "private";
  weekday?: RatePeriod[];
  weekend?: RatePeriod[];
  perEntryFlatRate?: number;
  dailyCap?: number;
}

export interface RatePeriod {
  start: string;
  end: string;
  vehicle?: VehicleType;
  per30Min?: number;
  perHour?: number;
  flatRate?: number;
}

export interface FreeParkingRules {
  sunday?: boolean;
  publicHoliday?: boolean;
  first30Min?: boolean;
  firstHour?: boolean;
}

export interface EarlyBirdRule {
  enterBefore: string;
  flatRate: number;
  until: string;
}

// ─── Availability ────────────────────────────────────────────────

export interface CarparkAvailability {
  carparkId: string;
  vehicleType: VehicleType;
  availableLots: number | null;
  totalLots: number | null;
  occupancyPct: number | null;
  updatedAt: string;
}

// ─── Search & Results ────────────────────────────────────────────

export interface ParkingSearchResult {
  carpark: Carpark;
  rateCard: RateCard | null;
  availability: CarparkAvailability | null;
  costBreakdown: CostBreakdown | null;
  walkingDistanceMeters: number | null;
  walkingTimeMinutes: number | null;
}

export interface CostBreakdown {
  totalCost: number;
  currency: "SGD";
  durationMinutes: number;
  periods: CostPeriod[];
  appliedRules: string[];
  notes: string[];
  conditionalFree: boolean;
}

export interface CostPeriod {
  startTime: string;
  endTime: string;
  rate: number;
  durationMinutes: number;
  cost: number;
  label: string;
}

// ─── Enums & Constants ───────────────────────────────────────────

export type VehicleType = "car" | "motorcycle" | "heavy_vehicle";

export type PaymentMethod = "cashcard" | "nets" | "credit_card" | "coupon";

export type SortBy = "cost" | "distance" | "walking_time";

// ─── Rate Calculator ──────────────────────────────────────────────

export interface RateCalculatorInput {
  rateCard: RateCard;
  startTime: string;
  durationMinutes: number;
  vehicleType?: VehicleType;
}

export interface RateCalculatorOutput {
  breakdown: CostBreakdown;
  warnings: string[];
}

export interface RateCalculationError {
  code: "UNPARSEABLE_RATE" | "INVALID_DURATION" | "MISSING_RATE_PERIOD";
  message: string;
  carparkId?: string;
}

// ─── API Response Types ──────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  meta?: {
    count?: number;
    cached?: boolean;
    cacheAge?: number;
  };
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}
