CREATE SCHEMA "experiences";
--> statement-breakpoint
CREATE TYPE "experiences"."booking_status" AS ENUM('CONFIRMED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "experiences"."experience_kind" AS ENUM('Cata de café', 'Cena maridada', 'Clase de cocina', 'Música en vivo', 'Recorrido por finca');--> statement-breakpoint
CREATE TYPE "experiences"."experience_status" AS ENUM('DRAFT', 'PUBLISHED', 'CANCELLED');--> statement-breakpoint
CREATE TABLE "experiences"."bookings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"experience_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"seats" smallint NOT NULL,
	"unit_price_cop" integer NOT NULL,
	"status" "experiences"."booking_status" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "bookings_seats" CHECK ("experiences"."bookings"."seats" between 1 and 6),
	CONSTRAINT "bookings_unit_price" CHECK ("experiences"."bookings"."unit_price_cop" >= 0),
	CONSTRAINT "bookings_code_format" CHECK ("experiences"."bookings"."code" ~ '^EXP-[A-HJ-NP-Z2-9]{6}$'),
	CONSTRAINT "bookings_cancel_consistency" CHECK (("experiences"."bookings"."status" = 'CANCELLED') = ("experiences"."bookings"."cancelled_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "experiences"."experiences" (
	"id" uuid PRIMARY KEY NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"title" text NOT NULL,
	"kind" "experiences"."experience_kind" NOT NULL,
	"description" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_minutes" smallint NOT NULL,
	"capacity" smallint NOT NULL,
	"seats_taken" smallint DEFAULT 0 NOT NULL,
	"price_cop" integer NOT NULL,
	"photo" text,
	"status" "experiences"."experience_status" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "experiences_capacity" CHECK ("experiences"."experiences"."capacity" between 2 and 60),
	CONSTRAINT "experiences_seats" CHECK ("experiences"."experiences"."seats_taken" between 0 and "experiences"."experiences"."capacity"),
	CONSTRAINT "experiences_duration" CHECK ("experiences"."experiences"."duration_minutes" between 30 and 480 and "experiences"."experiences"."duration_minutes" % 15 = 0),
	CONSTRAINT "experiences_price" CHECK ("experiences"."experiences"."price_cop" between 0 and 2000000 and "experiences"."experiences"."price_cop" % 100 = 0),
	CONSTRAINT "experiences_title_length" CHECK (char_length("experiences"."experiences"."title") between 5 and 90),
	CONSTRAINT "experiences_description_length" CHECK (char_length("experiences"."experiences"."description") between 30 and 1200),
	CONSTRAINT "experiences_photo_format" CHECK ("experiences"."experiences"."photo" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
ALTER TABLE "experiences"."bookings" ADD CONSTRAINT "bookings_experience_id_experiences_id_fk" FOREIGN KEY ("experience_id") REFERENCES "experiences"."experiences"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_code_unique" ON "experiences"."bookings" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_one_active_per_customer" ON "experiences"."bookings" USING btree ("experience_id","customer_id") WHERE "experiences"."bookings"."status" = 'CONFIRMED';--> statement-breakpoint
CREATE INDEX "bookings_customer_idx" ON "experiences"."bookings" USING btree ("customer_id","created_at");--> statement-breakpoint
CREATE INDEX "experiences_upcoming_idx" ON "experiences"."experiences" USING btree ("status","starts_at");--> statement-breakpoint
CREATE INDEX "experiences_restaurant_idx" ON "experiences"."experiences" USING btree ("restaurant_id","starts_at");