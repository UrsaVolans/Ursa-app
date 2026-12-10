// Общее для всех таблиц: схема ursa и поле «момент времени».
import { pgSchema, timestamp } from "drizzle-orm/pg-core";

export const ursa = pgSchema("ursa");

export const stamp = (name?: string) =>
  name ? timestamp(name, { withTimezone: true }) : timestamp({ withTimezone: true });
