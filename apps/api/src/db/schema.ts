import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  real,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
  customType,
  primaryKey,
} from "drizzle-orm/pg-core";

const geographyPoint = customType<{
  data: { lat: number; lng: number };
  driverData: string;
  dataType: "geography(POINT, 4326)";
}>({
  dataType() {
    return "geography(POINT, 4326)";
  },
  toDriver(value: { lat: number; lng: number }) {
    return `ST_MakePoint(${value.lng}, ${value.lat})::geography`;
  },
  fromDriver(value: string) {
    return value as unknown as { lat: number; lng: number };
  },
});

const textArray = customType<{
  data: string[];
  driverData: string[];
  dataType: "text[]";
}>({
  dataType() {
    return "text[]";
  },
  toDriver(value: string[]) {
    return value;
  },
  fromDriver(value: string[]) {
    return value;
  },
});

export const carparks = pgTable("carparks", {
  id: uuid("id").primaryKey().defaultRandom(),
  externalId: text("external_id").unique(),
  name: text("name").notNull(),
  operator: text("operator").notNull(),
  operatorType: text("operator_type").notNull(),
  address: text("address"),
  postalCode: text("postal_code"),
  location: geographyPoint("location").notNull(),
  totalLots: integer("total_lots"),
  sheltered: boolean("sheltered").default(false),
  hasEvCharger: boolean("has_ev_charger").default(false),
  hasMotorcycle: boolean("has_motorcycle").default(true),
  hasDisabled: boolean("has_disabled").default(false),
  hasBicycle: boolean("has_bicycle").default(false),
  paymentMethods: textArray("payment_methods"),
  source: text("source"),
  confidence: real("confidence").default(0.8),
  lastVerified: timestamp("last_verified", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  isActive: boolean("is_active").default(true),
}, (table) => ({
  locationIdx: index("idx_carparks_location").using("gist", table.location),
  operatorTypeIdx: index("idx_carparks_operator_type").on(table.operatorType),
}));

export const rateCards = pgTable("rate_cards", {
  id: uuid("id").primaryKey().defaultRandom(),
  carparkId: uuid("carpark_id").references(() => carparks.id, { onDelete: "cascade" }).notNull(),
  rates: jsonb("rates").notNull(),
  effectiveFrom: text("effective_from").notNull(),
  effectiveTo: text("effective_to"),
  source: text("source"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  carparkEffectiveIdx: index("idx_rate_cards_carpark").on(table.carparkId, table.effectiveTo),
}));

export const carparkAvailability = pgTable("carpark_availability", {
  carparkId: uuid("carpark_id").references(() => carparks.id, { onDelete: "cascade" }).notNull(),
  vehicleType: text("vehicle_type").default("car").notNull(),
  availableLots: integer("available_lots"),
  totalLots: integer("total_lots"),
  occupancyPct: real("occupancy_pct"),
  source: text("source"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.carparkId, table.vehicleType] }),
}));

export const erpGantries = pgTable("erp_gantries", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  location: geographyPoint("location").notNull(),
  direction: text("direction"),
  rates: jsonb("rates").notNull(),
  effectiveFrom: text("effective_from").notNull(),
  effectiveTo: text("effective_to"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  locationIdx: index("idx_erp_gantries_location").using("gist", table.location),
}));

export const userLocations = pgTable("user_locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  label: text("label").notNull(),
  address: text("address"),
  location: geographyPoint("location").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  userIdx: index("idx_user_locations_user").on(table.userId),
}));

export const userReports = pgTable("user_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  carparkId: uuid("carpark_id").references(() => carparks.id),
  reportType: text("report_type").notNull(),
  details: jsonb("details"),
  status: text("status").default("pending").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const rateHistory = pgTable("rate_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  carparkId: uuid("carpark_id").references(() => carparks.id).notNull(),
  oldRates: jsonb("old_rates"),
  newRates: jsonb("new_rates"),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow(),
  source: text("source"),
});
