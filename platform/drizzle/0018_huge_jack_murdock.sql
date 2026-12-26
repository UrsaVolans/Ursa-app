CREATE TABLE "ursa"."ideas" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"day" date NOT NULL,
	"text" text NOT NULL,
	"grown_kind" text,
	"grown_id" text,
	"kept_day" date
);
