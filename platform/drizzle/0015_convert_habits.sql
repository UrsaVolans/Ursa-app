-- Habits become "Yes / no", "Count" and "Time" with "At least" and "At most" (#657).
-- The same rules in code, for files of version 1: src/lib/habit-convert.ts.

-- A yes/no habit for giving something up becomes a usual yes/no habit. Until now a day without a
-- slip was a success, so every planned day that is over gets a mark, and a slip becomes a day that
-- is not done. Today stays open.
WITH "moment" AS (
	SELECT ((now() AT TIME ZONE 'Europe/Helsinki') - interval '4 hours')::date AS "today"
), "own" AS (
	SELECT
		h."id",
		h."weekdays",
		coalesce(
			h."start_date",
			least(
				((h."created_at" AT TIME ZONE 'Europe/Helsinki') - interval '4 hours')::date,
				(SELECT min(m."day") FROM "ursa"."habit_marks" m WHERE m."habit_id" = h."id" AND m."deleted_at" IS NULL)
			)
		) AS "first",
		CASE
			WHEN h."archived" THEN least(
				"moment"."today" - 1,
				coalesce(h."end_date", ((h."updated_at" AT TIME ZONE 'Europe/Helsinki') - interval '4 hours')::date)
			)
			ELSE "moment"."today" - 1
		END AS "last"
	FROM "ursa"."habits" h CROSS JOIN "moment"
	WHERE h."dir" = 'quit' AND h."kind" = 'yesno' AND h."deleted_at" IS NULL
)
INSERT INTO "ursa"."habit_marks" ("id", "habit_id", "day", "value", "slip", "created_at", "updated_at")
SELECT o."id" || '_' || d."day", o."id", d."day", 1, false, now(), now()
FROM "own" o
CROSS JOIN LATERAL (
	SELECT generate_series(o."first"::timestamp, o."last"::timestamp, interval '1 day')::date AS "day"
) d
WHERE cardinality(o."weekdays") = 0 OR (extract(isodow FROM d."day")::int - 1) = ANY (o."weekdays")
ON CONFLICT ("habit_id", "day") DO UPDATE SET
	"value" = CASE WHEN "habit_marks"."slip" AND "habit_marks"."deleted_at" IS NULL THEN 0 ELSE 1 END,
	"slip" = false,
	"deleted_at" = NULL,
	"updated_at" = now();
--> statement-breakpoint
-- What is left of these habits: slips outside the plan and the mark of today.
UPDATE "ursa"."habit_marks" m
SET "value" = 0, "slip" = false, "updated_at" = now()
FROM "ursa"."habits" h
WHERE h."id" = m."habit_id" AND h."dir" = 'quit' AND h."kind" = 'yesno'
	AND (m."slip" OR m."day" >= ((now() AT TIME ZONE 'Europe/Helsinki') - interval '4 hours')::date);
--> statement-breakpoint
-- Habits themselves. Giving up did not count toward the balance unless it was switched on: this
-- stays as it was. An archived habit without an end date keeps the day it ended on.
UPDATE "ursa"."habits" SET
	"end_date" = CASE
		WHEN "archived" THEN coalesce("end_date", (("updated_at" AT TIME ZONE 'Europe/Helsinki') - interval '4 hours')::date)
		ELSE "end_date"
	END,
	"in_balance" = CASE WHEN "dir" = 'quit' THEN coalesce("in_balance", false) ELSE "in_balance" END,
	"goal" = CASE WHEN "dir" = 'quit' AND "kind" = 'yesno' THEN 1 ELSE "goal" END,
	"dir" = CASE WHEN "dir" = 'quit' AND "kind" = 'yesno' THEN 'build' ELSE "dir" END,
	"kind" = CASE WHEN "kind" = 'amount' THEN 'count' ELSE "kind" END,
	"updated_at" = now()
WHERE "dir" = 'quit' OR "kind" = 'amount';
