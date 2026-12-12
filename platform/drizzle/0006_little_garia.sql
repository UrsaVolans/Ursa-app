CREATE TABLE "ursa"."diary" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"day" date NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"mood" smallint,
	"fav" boolean DEFAULT false NOT NULL,
	"photo_id" text
);
--> statement-breakpoint
ALTER TABLE "ursa"."diary" ADD CONSTRAINT "diary_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "ursa"."photos"("id") ON DELETE no action ON UPDATE no action;