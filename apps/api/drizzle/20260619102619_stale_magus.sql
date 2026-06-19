CREATE EXTENSION IF NOT EXISTS postgis;
--> statement-breakpoint
CREATE TABLE "carpark_availability" (
	"carpark_id" uuid NOT NULL,
	"vehicle_type" text DEFAULT 'car' NOT NULL,
	"available_lots" integer,
	"total_lots" integer,
	"occupancy_pct" real,
	"source" text,
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "carpark_availability_carpark_id_vehicle_type_pk" PRIMARY KEY("carpark_id","vehicle_type")
);
--> statement-breakpoint
CREATE TABLE "carparks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"external_id" text,
	"name" text NOT NULL,
	"operator" text NOT NULL,
	"operator_type" text NOT NULL,
	"address" text,
	"postal_code" text,
	"location" geography(POINT, 4326) NOT NULL,
	"total_lots" integer,
	"sheltered" boolean DEFAULT false,
	"has_ev_charger" boolean DEFAULT false,
	"has_motorcycle" boolean DEFAULT true,
	"has_disabled" boolean DEFAULT false,
	"has_bicycle" boolean DEFAULT false,
	"payment_methods" text[],
	"source" text,
	"confidence" real DEFAULT 0.8,
	"last_verified" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	"is_active" boolean DEFAULT true,
	CONSTRAINT "carparks_external_id_unique" UNIQUE("external_id")
);
--> statement-breakpoint
CREATE TABLE "erp_gantries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"location" geography(POINT, 4326) NOT NULL,
	"direction" text,
	"rates" jsonb NOT NULL,
	"effective_from" text NOT NULL,
	"effective_to" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rate_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"carpark_id" uuid NOT NULL,
	"rates" jsonb NOT NULL,
	"effective_from" text NOT NULL,
	"effective_to" text,
	"source" text,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rate_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"carpark_id" uuid NOT NULL,
	"old_rates" jsonb,
	"new_rates" jsonb,
	"changed_at" timestamp with time zone DEFAULT now(),
	"source" text
);
--> statement-breakpoint
CREATE TABLE "user_locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"label" text NOT NULL,
	"address" text,
	"location" geography(POINT, 4326) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"carpark_id" uuid,
	"report_type" text NOT NULL,
	"details" jsonb,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "carpark_availability" ADD CONSTRAINT "carpark_availability_carpark_id_carparks_id_fk" FOREIGN KEY ("carpark_id") REFERENCES "public"."carparks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_cards" ADD CONSTRAINT "rate_cards_carpark_id_carparks_id_fk" FOREIGN KEY ("carpark_id") REFERENCES "public"."carparks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_history" ADD CONSTRAINT "rate_history_carpark_id_carparks_id_fk" FOREIGN KEY ("carpark_id") REFERENCES "public"."carparks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_reports" ADD CONSTRAINT "user_reports_carpark_id_carparks_id_fk" FOREIGN KEY ("carpark_id") REFERENCES "public"."carparks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_carparks_location" ON "carparks" USING gist ("location");--> statement-breakpoint
CREATE INDEX "idx_carparks_operator_type" ON "carparks" USING btree ("operator_type");--> statement-breakpoint
CREATE INDEX "idx_erp_gantries_location" ON "erp_gantries" USING gist ("location");--> statement-breakpoint
CREATE INDEX "idx_rate_cards_carpark" ON "rate_cards" USING btree ("carpark_id","effective_to");--> statement-breakpoint
CREATE INDEX "idx_user_locations_user" ON "user_locations" USING btree ("user_id");