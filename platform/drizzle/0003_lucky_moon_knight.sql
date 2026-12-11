ALTER TABLE "ursa"."tasks" ADD COLUMN "repeat" jsonb;--> statement-breakpoint
ALTER TABLE "ursa"."tasks" ADD COLUMN "repeat_done" date[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "ursa"."tasks" ADD COLUMN "repeat_skip" date[] DEFAULT '{}' NOT NULL;