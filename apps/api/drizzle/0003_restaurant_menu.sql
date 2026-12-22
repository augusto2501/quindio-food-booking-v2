CREATE TYPE "restaurants"."menu_category" AS ENUM('Entradas', 'Platos fuertes', 'Postres', 'Bebidas');--> statement-breakpoint
CREATE TABLE "restaurants"."menu_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"category" "restaurants"."menu_category" NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price_cop" integer NOT NULL,
	"photo" text,
	"available" boolean DEFAULT true NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "menu_items_price" CHECK ("restaurants"."menu_items"."price_cop" between 1000 and 1000000 and "restaurants"."menu_items"."price_cop" % 100 = 0),
	CONSTRAINT "menu_items_name_length" CHECK (char_length("restaurants"."menu_items"."name") between 3 and 80),
	CONSTRAINT "menu_items_description_length" CHECK (char_length("restaurants"."menu_items"."description") <= 240),
	CONSTRAINT "menu_items_photo_format" CHECK ("restaurants"."menu_items"."photo" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "menu_items_position" CHECK ("restaurants"."menu_items"."position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "restaurants"."menu_items" ADD CONSTRAINT "menu_items_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "menu_items_name_unique" ON "restaurants"."menu_items" USING btree ("restaurant_id",lower("name"));--> statement-breakpoint
CREATE INDEX "menu_items_order_idx" ON "restaurants"."menu_items" USING btree ("restaurant_id","category","position");