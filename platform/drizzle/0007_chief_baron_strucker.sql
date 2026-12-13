ALTER TABLE "ursa"."spheres" ADD COLUMN "rating" smallint;--> statement-breakpoint
ALTER TABLE "ursa"."spheres" ADD COLUMN "rated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ursa"."spheres" ADD CONSTRAINT "spheres_rating_range" CHECK ("ursa"."spheres"."rating" between 1 and 10);