CREATE SCHEMA "identity";
--> statement-breakpoint
CREATE SCHEMA "restaurants";
--> statement-breakpoint
CREATE SCHEMA "reservations";
--> statement-breakpoint
CREATE SCHEMA "notifications";
--> statement-breakpoint
CREATE TYPE "identity"."role" AS ENUM('CUSTOMER', 'RESTAURANT_OWNER', 'ADMIN');--> statement-breakpoint
CREATE TYPE "restaurants"."cuisine" AS ENUM('Típica paisa', 'Cafetera de autor', 'Parrilla', 'Pescados y mariscos', 'Italiana', 'Vegetariana', 'Internacional', 'Fusión', 'Cafetería y repostería');--> statement-breakpoint
CREATE TYPE "restaurants"."municipality" AS ENUM('Armenia', 'Buenavista', 'Calarcá', 'Circasia', 'Córdoba', 'Filandia', 'Génova', 'La Tebaida', 'Montenegro', 'Pijao', 'Quimbaya', 'Salento');--> statement-breakpoint
CREATE TYPE "restaurants"."restaurant_status" AS ENUM('DRAFT', 'PUBLISHED');--> statement-breakpoint
CREATE TYPE "reservations"."actor_role" AS ENUM('CUSTOMER', 'RESTAURANT_OWNER', 'ADMIN');--> statement-breakpoint
CREATE TYPE "reservations"."reservation_status" AS ENUM('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');--> statement-breakpoint
CREATE TYPE "notifications"."delivery_status" AS ENUM('SENT', 'FAILED');--> statement-breakpoint
CREATE TABLE "identity"."refresh_tokens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"family_expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refresh_tokens_expiry" CHECK ("identity"."refresh_tokens"."expires_at" <= "identity"."refresh_tokens"."family_expires_at")
);
--> statement-breakpoint
CREATE TABLE "identity"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "identity"."role" NOT NULL,
	"session_version" integer DEFAULT 1 NOT NULL,
	"failed_login_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"privacy_policy_version" text NOT NULL,
	"privacy_accepted_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "users_email_format" CHECK ("identity"."users"."email" ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
	CONSTRAINT "users_phone_format" CHECK ("identity"."users"."phone" ~ '^3[0-9]{9}$'),
	CONSTRAINT "users_full_name_length" CHECK (char_length("identity"."users"."full_name") between 3 and 120),
	CONSTRAINT "users_failed_attempts" CHECK ("identity"."users"."failed_login_attempts" >= 0),
	CONSTRAINT "users_session_version" CHECK ("identity"."users"."session_version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "restaurants"."dining_tables" (
	"id" uuid PRIMARY KEY NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"label" text NOT NULL,
	"capacity" smallint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "dining_tables_capacity" CHECK ("restaurants"."dining_tables"."capacity" between 1 and 20)
);
--> statement-breakpoint
CREATE TABLE "restaurants"."opening_hours" (
	"restaurant_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"opens" time NOT NULL,
	"closes" time NOT NULL,
	CONSTRAINT "opening_hours_restaurant_id_weekday_pk" PRIMARY KEY("restaurant_id","weekday"),
	CONSTRAINT "opening_hours_weekday" CHECK ("restaurants"."opening_hours"."weekday" between 0 and 6),
	CONSTRAINT "opening_hours_order" CHECK ("restaurants"."opening_hours"."closes" > "restaurants"."opening_hours"."opens")
);
--> statement-breakpoint
CREATE TABLE "restaurants"."restaurants" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"status" "restaurants"."restaurant_status" NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"municipality" "restaurants"."municipality" NOT NULL,
	"address" text NOT NULL,
	"cuisine" "restaurants"."cuisine" NOT NULL,
	"phone" text NOT NULL,
	"price_level" smallint NOT NULL,
	"reservation_minutes" smallint NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "restaurants_slug_format" CHECK ("restaurants"."restaurants"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "restaurants_price_level" CHECK ("restaurants"."restaurants"."price_level" between 1 and 4),
	CONSTRAINT "restaurants_reservation_minutes" CHECK ("restaurants"."restaurants"."reservation_minutes" in (60, 90, 120, 150)),
	CONSTRAINT "restaurants_phone_format" CHECK ("restaurants"."restaurants"."phone" ~ '^3[0-9]{9}$'),
	CONSTRAINT "restaurants_description_length" CHECK (char_length("restaurants"."restaurants"."description") between 40 and 1200),
	CONSTRAINT "restaurants_version" CHECK ("restaurants"."restaurants"."version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "reservations"."reservation_history" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reservation_id" uuid NOT NULL,
	"status" "reservations"."reservation_status" NOT NULL,
	"actor_id" uuid NOT NULL,
	"actor_role" "reservations"."actor_role" NOT NULL,
	"reason" text,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reservations"."reservations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"restaurant_name" text NOT NULL,
	"table_id" uuid NOT NULL,
	"table_label" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"party_size" smallint NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" "reservations"."reservation_status" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reservations_time_order" CHECK ("reservations"."reservations"."ends_at" > "reservations"."reservations"."starts_at"),
	CONSTRAINT "reservations_party_size" CHECK ("reservations"."reservations"."party_size" between 1 and 20),
	CONSTRAINT "reservations_code_format" CHECK ("reservations"."reservations"."code" ~ '^QFB-[A-HJ-NP-Z2-9]{6}$'),
	CONSTRAINT "reservations_notes_length" CHECK ("reservations"."reservations"."notes" is null or char_length("reservations"."reservations"."notes") <= 300)
);
--> statement-breakpoint
CREATE TABLE "notifications"."deliveries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"idempotency_key" text NOT NULL,
	"template" text NOT NULL,
	"recipient_id" uuid NOT NULL,
	"status" "notifications"."delivery_status" NOT NULL,
	"attempts" smallint NOT NULL,
	"error" text,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "deliveries_attempts" CHECK ("notifications"."deliveries"."attempts" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "identity"."refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "identity"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restaurants"."dining_tables" ADD CONSTRAINT "dining_tables_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restaurants"."opening_hours" ADD CONSTRAINT "opening_hours_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations"."reservation_history" ADD CONSTRAINT "reservation_history_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "reservations"."reservations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_hash_unique" ON "identity"."refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_idx" ON "identity"."refresh_tokens" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_idx" ON "identity"."refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "identity"."users" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "dining_tables_label_unique" ON "restaurants"."dining_tables" USING btree ("restaurant_id",lower("label"));--> statement-breakpoint
CREATE UNIQUE INDEX "restaurants_slug_unique" ON "restaurants"."restaurants" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "restaurants_owner_idx" ON "restaurants"."restaurants" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "restaurants_public_search_idx" ON "restaurants"."restaurants" USING btree ("status","municipality","cuisine");--> statement-breakpoint
CREATE INDEX "reservation_history_reservation_idx" ON "reservations"."reservation_history" USING btree ("reservation_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_code_unique" ON "reservations"."reservations" USING btree ("code");--> statement-breakpoint
CREATE INDEX "reservations_customer_idx" ON "reservations"."reservations" USING btree ("customer_id","starts_at");--> statement-breakpoint
CREATE INDEX "reservations_restaurant_day_idx" ON "reservations"."reservations" USING btree ("restaurant_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "deliveries_idempotency_unique" ON "notifications"."deliveries" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "deliveries_recipient_idx" ON "notifications"."deliveries" USING btree ("recipient_id","at");