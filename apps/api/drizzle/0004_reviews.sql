CREATE SCHEMA "reviews";
--> statement-breakpoint
CREATE TABLE "reviews"."reviews" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reservation_id" uuid NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"restaurant_name" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"author_name" text NOT NULL,
	"rating" smallint NOT NULL,
	"comment" text NOT NULL,
	"visited_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"reply" text,
	"replied_at" timestamp with time zone,
	CONSTRAINT "reviews_rating" CHECK ("reviews"."reviews"."rating" between 1 and 5),
	CONSTRAINT "reviews_comment_length" CHECK (char_length("reviews"."reviews"."comment") between 10 and 800),
	CONSTRAINT "reviews_reply_length" CHECK ("reviews"."reviews"."reply" is null or char_length("reviews"."reviews"."reply") between 2 and 600),
	CONSTRAINT "reviews_reply_consistency" CHECK (("reviews"."reviews"."reply" is null) = ("reviews"."reviews"."replied_at" is null)),
	CONSTRAINT "reviews_visit_before_review" CHECK ("reviews"."reviews"."visited_at" <= "reviews"."reviews"."created_at")
);
--> statement-breakpoint
ALTER TABLE "restaurants"."restaurants" ADD COLUMN "rating_sum" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants"."restaurants" ADD COLUMN "rating_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_reservation_unique" ON "reviews"."reviews" USING btree ("reservation_id");--> statement-breakpoint
CREATE INDEX "reviews_restaurant_idx" ON "reviews"."reviews" USING btree ("restaurant_id","created_at");--> statement-breakpoint
CREATE INDEX "reviews_customer_idx" ON "reviews"."reviews" USING btree ("customer_id","created_at");--> statement-breakpoint
ALTER TABLE "restaurants"."restaurants" ADD CONSTRAINT "restaurants_rating" CHECK ("restaurants"."restaurants"."rating_count" >= 0 and "restaurants"."restaurants"."rating_sum" between "restaurants"."restaurants"."rating_count" and 5 * "restaurants"."restaurants"."rating_count");