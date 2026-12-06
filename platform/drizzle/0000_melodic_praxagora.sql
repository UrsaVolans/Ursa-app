CREATE SCHEMA IF NOT EXISTS "ursa";
--> statement-breakpoint
CREATE TABLE "ursa"."habit_marks" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"habit_id" text NOT NULL,
	"day" date NOT NULL,
	"value" double precision DEFAULT 0 NOT NULL,
	"slip" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ursa"."habit_spheres" (
	"habit_id" text NOT NULL,
	"sphere_id" text NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "habit_spheres_habit_id_sphere_id_pk" PRIMARY KEY("habit_id","sphere_id")
);
--> statement-breakpoint
CREATE TABLE "ursa"."habits" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"dir" text DEFAULT 'build' NOT NULL,
	"goal" double precision DEFAULT 1 NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"step" double precision,
	"weekdays" smallint[] DEFAULT '{0,1,2,3,4,5,6}' NOT NULL,
	"day_part" text DEFAULT 'any' NOT NULL,
	"color" text NOT NULL,
	"project_id" text,
	"archived" boolean DEFAULT false NOT NULL,
	"order" double precision,
	"order_s" double precision,
	"order_p" double precision,
	"order_n" double precision,
	"now_day" date,
	"start_date" date,
	"end_date" date
);
--> statement-breakpoint
CREATE TABLE "ursa"."leftovers" (
	"collection" text NOT NULL,
	"id" text NOT NULL,
	"data" jsonb NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leftovers_collection_id_pk" PRIMARY KEY("collection","id")
);
--> statement-breakpoint
CREATE TABLE "ursa"."milestones" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" text NOT NULL,
	"title" text NOT NULL,
	"order" double precision,
	"achieved" date
);
--> statement-breakpoint
CREATE TABLE "ursa"."outbox" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"kind" text NOT NULL,
	"project_id" text,
	"ref_id" text NOT NULL,
	"text" text NOT NULL,
	"day" date NOT NULL,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ursa"."photos" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"data" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ursa"."project_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"project_id" text NOT NULL,
	"date" date NOT NULL,
	"text" text NOT NULL,
	"photo_id" text
);
--> statement-breakpoint
CREATE TABLE "ursa"."project_spheres" (
	"project_id" text NOT NULL,
	"sphere_id" text NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "project_spheres_project_id_sphere_id_pk" PRIMARY KEY("project_id","sphere_id")
);
--> statement-breakpoint
CREATE TABLE "ursa"."projects" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"vision" text DEFAULT '' NOT NULL,
	"icon" text,
	"cover" text,
	"year" integer,
	"deadline" date,
	"status" text DEFAULT 'active' NOT NULL,
	"next_task_id" text,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"obsidian_note" text DEFAULT '' NOT NULL,
	"order" double precision,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ursa"."sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"user_agent" text
);
--> statement-breakpoint
CREATE TABLE "ursa"."settings" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"theme" text DEFAULT 'B' NOT NULL,
	"group_mode" jsonb,
	"show_rating" boolean DEFAULT false NOT NULL,
	"spheres_setup" boolean DEFAULT false NOT NULL,
	"last_export_at" timestamp with time zone,
	"schema_version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ursa"."spheres" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"includes" text DEFAULT '' NOT NULL,
	"vision" text DEFAULT '' NOT NULL,
	"color" text NOT NULL,
	"icon" text NOT NULL,
	"order" double precision,
	"archived" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ursa"."task_spheres" (
	"task_id" text NOT NULL,
	"sphere_id" text NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "task_spheres_task_id_sphere_id_pk" PRIMARY KEY("task_id","sphere_id")
);
--> statement-breakpoint
CREATE TABLE "ursa"."tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"title" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"project_id" text,
	"date" date,
	"day_part" text DEFAULT 'any' NOT NULL,
	"order" double precision,
	"order_s" double precision,
	"order_p" double precision,
	"order_n" double precision,
	"status" text DEFAULT 'open' NOT NULL,
	"done_at" timestamp with time zone,
	"rating" smallint,
	"first_planned_date" date,
	"carried_count" integer DEFAULT 0 NOT NULL,
	"now_day" date
);
--> statement-breakpoint
CREATE TABLE "ursa"."time_entries" (
	"task_id" text NOT NULL,
	"day" date NOT NULL,
	"minutes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "time_entries_task_id_day_pk" PRIMARY KEY("task_id","day")
);
--> statement-breakpoint
ALTER TABLE "ursa"."habit_marks" ADD CONSTRAINT "habit_marks_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "ursa"."habits"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."habit_spheres" ADD CONSTRAINT "habit_spheres_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "ursa"."habits"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."habit_spheres" ADD CONSTRAINT "habit_spheres_sphere_id_spheres_id_fk" FOREIGN KEY ("sphere_id") REFERENCES "ursa"."spheres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."habits" ADD CONSTRAINT "habits_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "ursa"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."milestones" ADD CONSTRAINT "milestones_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "ursa"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."outbox" ADD CONSTRAINT "outbox_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "ursa"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."project_notes" ADD CONSTRAINT "project_notes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "ursa"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."project_notes" ADD CONSTRAINT "project_notes_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "ursa"."photos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."project_spheres" ADD CONSTRAINT "project_spheres_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "ursa"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."project_spheres" ADD CONSTRAINT "project_spheres_sphere_id_spheres_id_fk" FOREIGN KEY ("sphere_id") REFERENCES "ursa"."spheres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."projects" ADD CONSTRAINT "projects_next_task_id_tasks_id_fk" FOREIGN KEY ("next_task_id") REFERENCES "ursa"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."task_spheres" ADD CONSTRAINT "task_spheres_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "ursa"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."task_spheres" ADD CONSTRAINT "task_spheres_sphere_id_spheres_id_fk" FOREIGN KEY ("sphere_id") REFERENCES "ursa"."spheres"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."tasks" ADD CONSTRAINT "tasks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "ursa"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ursa"."time_entries" ADD CONSTRAINT "time_entries_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "ursa"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "habit_marks_habit_id_day_index" ON "ursa"."habit_marks" USING btree ("habit_id","day");--> statement-breakpoint
CREATE INDEX "habit_marks_day_index" ON "ursa"."habit_marks" USING btree ("day");--> statement-breakpoint
CREATE INDEX "habit_spheres_sphere_id_index" ON "ursa"."habit_spheres" USING btree ("sphere_id");--> statement-breakpoint
CREATE INDEX "milestones_project_id_index" ON "ursa"."milestones" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "outbox_delivered_at_index" ON "ursa"."outbox" USING btree ("delivered_at");--> statement-breakpoint
CREATE INDEX "project_notes_project_id_date_index" ON "ursa"."project_notes" USING btree ("project_id","date");--> statement-breakpoint
CREATE INDEX "project_spheres_sphere_id_index" ON "ursa"."project_spheres" USING btree ("sphere_id");--> statement-breakpoint
CREATE INDEX "projects_year_index" ON "ursa"."projects" USING btree ("year");--> statement-breakpoint
CREATE INDEX "sessions_expires_at_index" ON "ursa"."sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "task_spheres_sphere_id_index" ON "ursa"."task_spheres" USING btree ("sphere_id");--> statement-breakpoint
CREATE INDEX "tasks_date_index" ON "ursa"."tasks" USING btree ("date");--> statement-breakpoint
CREATE INDEX "tasks_project_id_index" ON "ursa"."tasks" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "time_entries_day_index" ON "ursa"."time_entries" USING btree ("day");