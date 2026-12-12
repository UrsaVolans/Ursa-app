CREATE TABLE "ursa"."day_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"day" date NOT NULL,
	"time" text NOT NULL,
	"text" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "day_logs_day_index" ON "ursa"."day_logs" USING btree ("day");