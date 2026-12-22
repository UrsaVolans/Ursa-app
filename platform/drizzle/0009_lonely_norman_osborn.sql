CREATE TABLE "ursa"."sphere_period_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"sphere_id" text NOT NULL,
	"period_key" text NOT NULL,
	"text" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ursa"."sphere_ratings" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"sphere_id" text NOT NULL,
	"day" date NOT NULL,
	"value" smallint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ursa"."sphere_period_notes" ADD CONSTRAINT "sphere_period_notes_sphere_id_spheres_id_fk" FOREIGN KEY ("sphere_id") REFERENCES "ursa"."spheres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."sphere_ratings" ADD CONSTRAINT "sphere_ratings_sphere_id_spheres_id_fk" FOREIGN KEY ("sphere_id") REFERENCES "ursa"."spheres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sphere_period_notes_sphere_id_period_key_index" ON "ursa"."sphere_period_notes" USING btree ("sphere_id","period_key");--> statement-breakpoint
CREATE UNIQUE INDEX "sphere_ratings_sphere_id_day_index" ON "ursa"."sphere_ratings" USING btree ("sphere_id","day");--> statement-breakpoint
CREATE INDEX "sphere_ratings_day_index" ON "ursa"."sphere_ratings" USING btree ("day");