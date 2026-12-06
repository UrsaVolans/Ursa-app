import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  schemaFilter: ["ursa"],
  // Служебная таблица миграций — тоже в схеме ursa: у Урсы будет свой логин с правами только на неё.
  migrations: { schema: "ursa", table: "__drizzle_migrations" },
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
