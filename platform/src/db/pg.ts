// Shared schema helpers: the `ursa` PostgreSQL schema and timezone-aware timestamp column.
import { pgSchema, timestamp } from "drizzle-orm/pg-core";

export const ursa = pgSchema("ursa");

export const stamp = (name?: string) =>
  name ? timestamp(name, { withTimezone: true }) : timestamp({ withTimezone: true });
